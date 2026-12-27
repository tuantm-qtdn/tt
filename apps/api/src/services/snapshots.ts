import {
  RESET_SNAPSHOT_KEEP,
  SAVE_TABLES,
  SAVE_VERSION,
  SNAPSHOT_EVERY_MS,
  SNAPSHOT_KEEP,
  SaveData,
  type SaveTable,
  type SnapshotView,
} from "@tt/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { saveToNineStages } from "../db/nine-stages.ts";
import { splitCultivation } from "../db/split-cultivation.ts";
import { eventLog, players, runs, snapshots } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { ownPlayer } from "../session.ts";
import { checkSaveSignature, signSave } from "./accounts.ts";
import { insertStarterRows, starterSpiritRoot } from "./player.ts";
import { lockPlayer, type Tx } from "./runs.ts";

type Reason = SnapshotView["reason"];

/** Chủ hồ sơ không thuộc bản save: khôi phục hay nhập file không được đổi chủ. */
const OWNER_COLUMN = "account_id";

/** Khóa của bảng theo người chơi: players dùng id, các bảng khác dùng player_id. */
const keyOf = (t: SaveTable) => (t === "players" ? "id" : "player_id");

async function schemaVersion(tx: Tx): Promise<number> {
  try {
    const r = await tx.execute<{ n: string }>(
      sql`select count(*)::text as n from drizzle.__drizzle_migrations`,
    );
    return Number(r[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

/** Đọc toàn bộ dữ liệu người chơi thành một bản save. */
async function dump(tx: Tx, playerId: string, now: number): Promise<SaveData> {
  const tables = {} as Record<SaveTable, Record<string, unknown>[]>;
  for (const t of SAVE_TABLES) {
    // Cột numeric/bigint ghi thành chuỗi: số JSON qua JS mất chính xác khi vượt 2^53.
    // jsonb_populate_record đọc lại chuỗi vào các cột này được, nên khôi phục không đổi.
    const columns = await tx.execute<{ c: string; t: string }>(
      sql`select column_name as c, data_type as t from information_schema.columns
          where table_schema = 'public' and table_name = ${t} order by ordinal_position`,
    );
    const select = sql.join(
      columns
        .filter(({ c }) => t !== "players" || c !== OWNER_COLUMN)
        .map(({ c, t: type }) =>
          type === "numeric" || type === "bigint"
            ? sql`x.${sql.identifier(c)}::text as ${sql.identifier(c)}`
            : sql`x.${sql.identifier(c)}`,
        ),
      sql`, `,
    );
    const r = await tx.execute<{ rows: Record<string, unknown>[] }>(
      sql`select coalesce(jsonb_agg(to_jsonb(y)), '[]'::jsonb) as rows from (
            select ${select} from ${sql.identifier(t)} x where x.${sql.identifier(keyOf(t))} = ${playerId}
          ) y`,
    );
    tables[t] = r[0]?.rows ?? [];
  }
  return SaveData.parse({
    format: "tt-save",
    version: SAVE_VERSION,
    schema: await schemaVersion(tx),
    createdAt: new Date(now).toISOString(),
    tables,
  });
}

/** Lịch sử trận đã xong và nhật ký. Trận đang chơi bỏ qua: không khôi phục giữa trận được. */
async function dumpHistory(tx: Tx, playerId: string): Promise<NonNullable<SaveData["history"]>> {
  const [r] = await tx.execute<NonNullable<SaveData["history"]>>(sql`
    select
      (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from runs r
        where r.player_id = ${playerId} and r.status <> 'active') as runs,
      (select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) from event_log e
        where e.player_id = ${playerId}) as event_log`);
  return { runs: r?.runs ?? [], event_log: r?.event_log ?? [] };
}

/** Thêm lại lịch sử đã lưu; dòng còn trong database thì bỏ qua, nên khôi phục hai lần không nhân đôi. */
async function mergeHistory(
  tx: Tx,
  playerId: string,
  history: NonNullable<SaveData["history"]>,
): Promise<void> {
  await insertRows(tx, "runs", playerId, history.runs);
  await insertRows(tx, "event_log", playerId, history.event_log);
}

const columnsOf = async (tx: Tx, table: string): Promise<string[]> =>
  (
    await tx.execute<{ c: string }>(
      sql`select column_name as c from information_schema.columns where table_schema = 'public' and table_name = ${table}`,
    )
  ).map((r) => r.c);

/** Chèn các dòng của bản save. Bản cũ thiếu cột mới thì cột đó nhận giá trị mặc định. */
async function insertRows(
  tx: Tx,
  table: SaveTable | "runs" | "event_log",
  playerId: string,
  saved: Record<string, unknown>[],
): Promise<void> {
  if (saved.length === 0) return;
  const rows = saved.map((r) => ({ ...r, player_id: playerId }));
  const present = new Set(rows.flatMap((r) => Object.keys(r)));
  const list = sql.join(
    (await columnsOf(tx, table)).filter((c) => present.has(c)).map((c) => sql.identifier(c)),
    sql`, `,
  );
  // Lịch sử giữ nguyên id cũ (event_log tự sinh id) và bỏ qua dòng còn sẵn; bảng khác vừa bị xóa trống.
  const history = table === "runs" || table === "event_log";
  await tx.execute(sql`
    insert into ${sql.identifier(table)} (${list}) ${history ? sql`overriding system value` : sql``}
    select ${list} from jsonb_populate_recordset(null::${sql.identifier(table)}, ${JSON.stringify(rows)}::jsonb)
    ${history ? sql`on conflict do nothing` : sql``}`);
}

async function insertSnapshot(tx: Tx, playerId: string, reason: Reason, now: number) {
  const data = await dump(tx, playerId, now);
  if (reason === "before-reset") data.history = await dumpHistory(tx, playerId);
  const [row] = await tx
    .insert(snapshots)
    .values({ playerId, reason, data, createdAt: new Date(now) })
    .returning();
  // Giữ 14 bản mới nhất; bản trước khi chơi lại đếm riêng.
  await tx.execute(sql`
    delete from snapshots where id in (
      select id from (
        select id, reason, row_number() over (
          partition by reason = 'before-reset' order by created_at desc
        ) as n from snapshots where player_id = ${playerId}
      ) s where n > case when reason = 'before-reset'
        then ${RESET_SNAPSHOT_KEEP}::int else ${SNAPSHOT_KEEP}::int end
    )`);
  return row;
}

const view = (r: { id: string; reason: string; createdAt: Date; bytes: number }): SnapshotView => ({
  id: r.id,
  reason: r.reason as Reason,
  createdAt: r.createdAt.toISOString(),
  bytes: r.bytes,
});

export async function listSnapshots(db: Db): Promise<SnapshotView[]> {
  const rows = await db
    .select({
      id: snapshots.id,
      reason: snapshots.reason,
      createdAt: snapshots.createdAt,
      bytes: sql<number>`octet_length(${snapshots.data}::text)`,
    })
    .from(snapshots)
    .innerJoin(players, eq(players.id, snapshots.playerId))
    .where(ownPlayer())
    .orderBy(desc(snapshots.createdAt));
  return rows.map((r) => view({ ...r, bytes: Number(r.bytes) }));
}

/** POST /snapshots: sao lưu ngay. */
export async function createSnapshot(db: Db, now: number): Promise<SnapshotView> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await insertSnapshot(tx, p.id, "manual", now);
    if (!row) throw new Error("không tạo được bản sao lưu");
    return view({ ...row, bytes: JSON.stringify(row.data).length });
  });
}

/** POST /snapshots/clear: xóa hết bản sao lưu của người đang gọi, tiến trình hiện tại giữ nguyên. */
export async function clearSnapshots(db: Db): Promise<{ deleted: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const rows = await tx
      .delete(snapshots)
      .where(eq(snapshots.playerId, p.id))
      .returning({ id: snapshots.id });
    return { deleted: rows.length };
  });
}

/**
 * Tự sao lưu khi bản gần nhất cũ hơn một ngày. Gọi từ GET /state: khóa dòng người chơi nên
 * hai tab gọi cùng lúc chỉ tạo một bản; lỗi ở đây không làm hỏng /state.
 */
export async function autoSnapshot(db: Db, now: number, log?: (e: unknown) => void): Promise<void> {
  try {
    const [latest] = await db
      .select({ at: snapshots.createdAt })
      .from(snapshots)
      .innerJoin(players, eq(players.id, snapshots.playerId))
      .where(ownPlayer())
      .orderBy(desc(snapshots.createdAt))
      .limit(1);
    if (latest && now - latest.at.getTime() < SNAPSHOT_EVERY_MS) return;
    await db.transaction(async (tx) => {
      const [p] = await tx
        .select()
        .from(players)
        .where(ownPlayer())
        .for("update", { skipLocked: true });
      if (!p) return;
      const [again] = await tx
        .select({ at: snapshots.createdAt })
        .from(snapshots)
        .where(eq(snapshots.playerId, p.id))
        .orderBy(desc(snapshots.createdAt))
        .limit(1);
      if (again && now - again.at.getTime() < SNAPSHOT_EVERY_MS) return;
      await insertSnapshot(tx, p.id, "auto", now);
    });
  } catch (e) {
    log?.(e);
  }
}

/** Ghi đè dữ liệu người chơi bằng bản save. Không xóa dòng players (cascade sẽ xóa snapshot). */
async function overwrite(tx: Tx, playerId: string, saved: SaveData): Promise<void> {
  const save = saveToNineStages(saved);
  const [active] = await tx
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.playerId, playerId), eq(runs.status, "active")));
  if (active)
    throw new AppError(
      "RUN_ALREADY_ACTIVE",
      409,
      "Đang có trận chưa kết thúc, xong trận rồi khôi phục",
    );
  // Dòng players: cập nhật các cột có trong bản save (bản cũ thiếu cột mới thì giữ nguyên).
  // Bản save trước khi có Đạo chủng: coi như chưa chọn, để người chơi chọn theo cảnh giới của bản đó.
  // Bản save trước khi có hào quang cũng vậy: linh thạch đã trả quay về thì hào quang mua bằng nó mất theo.
  const pRow = { dao_seeds: [], auras: [], ...save.tables.players[0] };
  const pCols = (await columnsOf(tx, "players")).filter(
    (c) => c !== "id" && c !== OWNER_COLUMN && c in pRow,
  );
  if (pCols.length > 0) {
    const json = JSON.stringify({ ...pRow, id: playerId });
    await tx.execute(sql`
      update players p set ${sql.join(
        pCols.map((c) => sql`${sql.identifier(c)} = s.${sql.identifier(c)}`),
        sql`, `,
      )}
      from jsonb_populate_record(null::players, ${json}::jsonb) s where p.id = ${playerId}`);
  }
  for (const t of SAVE_TABLES) {
    if (t === "players") continue;
    await tx.execute(sql`delete from ${sql.identifier(t)} where player_id = ${playerId}`);
    await insertRows(tx, t, playerId, save.tables[t]);
  }
  // Bản save từ trước khi mỗi tu sĩ tu luyện riêng.
  if (!save.tables.characters.some((c) => "realm_level" in c))
    await tx.execute(splitCultivation(playerId));
  if (save.history) await mergeHistory(tx, playerId, save.history);
  // Phiên bản tăng để client biết trạng thái đã đổi.
  await tx
    .update(players)
    .set({ version: sql`${players.version} + 1` })
    .where(eq(players.id, playerId));
}

/** POST /snapshots/:id/restore: tự sao lưu bản hiện tại trước khi ghi đè. */
export async function restoreSnapshot(db: Db, id: string, now: number): Promise<SnapshotView> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const [snap] = await tx
      .select()
      .from(snapshots)
      .where(and(eq(snapshots.id, id), eq(snapshots.playerId, p.id)));
    if (!snap) throw new AppError("NOT_FOUND", 404, "Không có bản sao lưu này");
    const save = SaveData.safeParse(snap.data);
    if (!save.success) throw new AppError("BAD_REQUEST", 400, "Bản sao lưu bị hỏng");
    const before = await insertSnapshot(tx, p.id, "before-restore", now);
    await overwrite(tx, p.id, save.data);
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "save.restored",
      payload: { snapshotId: id, from: snap.createdAt.toISOString(), backup: before?.id ?? null },
    });
    return view({ ...snap, bytes: JSON.stringify(snap.data).length });
  });
}

/**
 * POST /reset: chơi lại từ đầu như hồ sơ mới, sau khi tự sao lưu. Giữ dòng players vì xóa nó
 * thì cascade xóa luôn các bản sao lưu. Trận đang chơi (nếu có) bị bỏ.
 */
export async function resetGame(db: Db, name: string, seed: string, now: number): Promise<void> {
  await db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    await insertSnapshot(tx, p.id, "before-reset", now);
    for (const t of [...SAVE_TABLES, "runs", "event_log"] as const) {
      if (t === "players") continue;
      await tx.execute(sql`delete from ${sql.identifier(t)} where player_id = ${p.id}`);
    }
    // Mọi cột khác của players về mặc định, kể cả cột thêm sau này.
    const keep = new Set(["id", OWNER_COLUMN, "name", "spirit_root", "version"]);
    const defaults = (await columnsOf(tx, "players"))
      .filter((c) => !keep.has(c))
      .map((c) => sql`${sql.identifier(c)} = default`);
    await tx.execute(sql`update players set ${sql.join(defaults, sql`, `)} where id = ${p.id}`);
    await tx
      .update(players)
      .set({ name, spiritRoot: starterSpiritRoot(seed), version: p.version + 1 })
      .where(eq(players.id, p.id));
    await insertStarterRows(tx, p.id, { name, seed });
  });
}

/** GET /export: bản save hiện tại để tải về máy, ký bằng khóa của tài khoản. */
export async function exportSave(db: Db, now: number): Promise<SaveData & { sig?: string }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const save = await dump(tx, p.id, now);
    const sig = await signSave(tx, save);
    return sig ? { ...save, sig } : save;
  });
}

/** POST /import: nạp file save (kiểm bằng Zod), tự sao lưu bản hiện tại trước. */
export async function importSave(db: Db, body: unknown, now: number): Promise<{ ok: true }> {
  const save = SaveData.safeParse(body);
  if (!save.success) throw new AppError("BAD_REQUEST", 400, "File save không hợp lệ");
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    await checkSaveSignature(tx, body);
    await insertSnapshot(tx, p.id, "before-import", now);
    await overwrite(tx, p.id, save.data);
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "save.imported",
      payload: { from: save.data.createdAt },
    });
    return { ok: true as const };
  });
}
