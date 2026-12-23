import {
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
import { eventLog, players, runs, snapshots } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

type Reason = SnapshotView["reason"];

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
      columns.map(({ c, t: type }) =>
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

async function insertSnapshot(tx: Tx, playerId: string, reason: Reason, now: number) {
  const data = await dump(tx, playerId, now);
  const [row] = await tx
    .insert(snapshots)
    .values({ playerId, reason, data, createdAt: new Date(now) })
    .returning();
  // Giữ 14 bản mới nhất.
  await tx.execute(sql`
    delete from snapshots where player_id = ${playerId} and id not in (
      select id from snapshots where player_id = ${playerId} order by created_at desc limit ${SNAPSHOT_KEEP}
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

/**
 * Tự sao lưu khi bản gần nhất cũ hơn một ngày. Gọi từ GET /state: khóa dòng người chơi nên
 * hai tab gọi cùng lúc chỉ tạo một bản; lỗi ở đây không làm hỏng /state.
 */
export async function autoSnapshot(db: Db, now: number, log?: (e: unknown) => void): Promise<void> {
  try {
    const [latest] = await db
      .select({ at: snapshots.createdAt })
      .from(snapshots)
      .orderBy(desc(snapshots.createdAt))
      .limit(1);
    if (latest && now - latest.at.getTime() < SNAPSHOT_EVERY_MS) return;
    await db.transaction(async (tx) => {
      const [p] = await tx.select().from(players).limit(1).for("update", { skipLocked: true });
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
async function overwrite(tx: Tx, playerId: string, save: SaveData): Promise<void> {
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
  const cols = async (t: SaveTable) =>
    (
      await tx.execute<{ c: string }>(
        sql`select column_name as c from information_schema.columns where table_schema = 'public' and table_name = ${t}`,
      )
    ).map((r) => r.c);

  // Dòng players: cập nhật các cột có trong bản save (bản cũ thiếu cột mới thì giữ nguyên).
  const pRow = save.tables.players[0] ?? {};
  const pCols = (await cols("players")).filter((c) => c !== "id" && c in pRow);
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
    const rows = save.tables[t].map((r) => ({ ...r, player_id: playerId }));
    if (rows.length === 0) continue;
    const present = new Set(rows.flatMap((r) => Object.keys(r)));
    const use = (await cols(t)).filter((c) => present.has(c));
    const list = sql.join(
      use.map((c) => sql.identifier(c)),
      sql`, `,
    );
    await tx.execute(sql`
      insert into ${sql.identifier(t)} (${list})
      select ${list} from jsonb_populate_recordset(null::${sql.identifier(t)}, ${JSON.stringify(rows)}::jsonb)`);
  }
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

/** GET /export: bản save hiện tại để tải về máy. */
export async function exportSave(db: Db, now: number): Promise<SaveData> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    return dump(tx, p.id, now);
  });
}

/** POST /import: nạp file save (kiểm bằng Zod), tự sao lưu bản hiện tại trước. */
export async function importSave(db: Db, body: unknown, now: number): Promise<{ ok: true }> {
  const save = SaveData.safeParse(body);
  if (!save.success) throw new AppError("BAD_REQUEST", 400, "File save không hợp lệ");
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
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
