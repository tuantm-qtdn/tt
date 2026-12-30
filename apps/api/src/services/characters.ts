import {
  CHARACTERS,
  GAME_DATA,
  bossKillSec,
  characterUnlock,
  type GameState,
  type RecordsView,
  runRank,
  type UnlockContext,
} from "@tt/shared";
import { and, eq, max, ne, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, eventLog, players, runs, zoneProgress } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { ownPlayer } from "../session.ts";
import { lockPlayer, type Tx } from "./runs.ts";
import { newSpiritRoot } from "./spirit-root.ts";

type GameRecords = NonNullable<GameState["player"]>["records"];

/** Thành tích tích lũy dùng cho điều kiện mở khóa tu sĩ (mục 1.8b). */
export async function playerRecords(db: Db | Tx, playerId: string): Promise<GameRecords> {
  const [[r], [c], zones, [t]] = await Promise.all([
    db
      .select({
        elites: sql<string>`coalesce(sum((${runs.result}->>'elitesKilled')::int), 0)`,
        wins: sql<string>`count(*) filter (where ${runs.result}->>'status' = 'victory')`,
      })
      .from(runs)
      // Trận Tự tạo chỉnh được máu yêu thú nên không tính vào điều kiện mở khóa.
      .where(and(eq(runs.playerId, playerId), ne(runs.mode, "tu-tao"))),
    db
      .select({
        crafts: sql<string>`coalesce(sum(coalesce((${eventLog.payload}->'req'->>'times')::int, 1)), 0)`,
      })
      .from(eventLog)
      .where(and(eq(eventLog.playerId, playerId), eq(eventLog.type, "alchemy.crafted"))),
    db
      .selectDistinct({ zoneId: zoneProgress.zoneId })
      .from(zoneProgress)
      .where(
        and(
          eq(zoneProgress.playerId, playerId),
          eq(zoneProgress.cleared, true),
          // Phá một trọng tháp không phải phá đảo giới.
          ne(zoneProgress.mode, "leo-thap"),
        ),
      ),
    db
      .select({ floor: sql<string>`coalesce(sum(${zoneProgress.bestFloor}), 0)` })
      .from(zoneProgress)
      .where(and(eq(zoneProgress.playerId, playerId), eq(zoneProgress.mode, "leo-thap"))),
  ]);
  return {
    // Tổng số tầng đã vượt; leo tuần tự từ trọng 1 thì cũng là tầng cao nhất.
    towerFloor: Number(t?.floor ?? 0),
    elitesKilled: Number(r?.elites ?? 0),
    wins: Number(r?.wins ?? 0),
    crafts: Number(c?.crafts ?? 0),
    clearedZones: zones.map((z) => z.zoneId),
  };
}

/** Dòng của một tu sĩ đã mở khóa. Gọi sau lockPlayer nên không cần khóa thêm. */
export async function unlockedCharacter(tx: Tx, playerId: string, characterId: string) {
  const [c] = await tx
    .select()
    .from(characters)
    .where(and(eq(characters.playerId, playerId), eq(characters.characterId, characterId)));
  if (!c?.unlocked) throw new AppError("CHARACTER_LOCKED", 403, "Tu sĩ này chưa mở khóa");
  return c;
}

/** Cảnh giới cao nhất trong các tu sĩ đã mở, cho những thứ dùng chung. */
export async function highestRealmOf(tx: Db | Tx, playerId: string): Promise<number> {
  const [r] = await tx
    .select({ level: max(characters.realmLevel) })
    .from(characters)
    .where(and(eq(characters.playerId, playerId), eq(characters.unlocked, true)));
  return r?.level ?? 0;
}

export async function updateCharacter(
  tx: Tx,
  playerId: string,
  characterId: string,
  set: Partial<typeof characters.$inferInsert>,
): Promise<void> {
  await tx
    .update(characters)
    .set(set)
    .where(and(eq(characters.playerId, playerId), eq(characters.characterId, characterId)));
}

/** POST /characters/:id/unlock: mở khóa tu sĩ khi đủ điều kiện (mục 1.8b) và định linh căn riêng. */
export async function unlockCharacter(
  db: Db,
  characterId: string,
  seed: string,
): Promise<{ characterId: string }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const def = CHARACTERS.find((c) => c.id === characterId);
    if (!def) throw new AppError("BAD_REQUEST", 400, `Không có tu sĩ "${characterId}"`);
    const [row] = await tx
      .select()
      .from(characters)
      .where(and(eq(characters.playerId, p.id), eq(characters.characterId, characterId)));
    if (row?.unlocked) throw new AppError("CHARACTER_UNLOCKED", 409, "Tu sĩ này đã mở khóa");
    const ctx: UnlockContext = {
      realmLevel: await highestRealmOf(tx, p.id),
      ...(await playerRecords(tx, p.id)),
    };
    const u = characterUnlock(def, ctx);
    if (!u.met) throw new AppError("UNLOCK_NOT_MET", 409, `Chưa đủ điều kiện: ${u.text}`);
    const spiritRoot = newSpiritRoot(seed, characterId);
    await tx
      .insert(characters)
      .values({ playerId: p.id, characterId, unlocked: true, spiritRoot })
      .onConflictDoUpdate({
        target: [characters.playerId, characters.characterId],
        set: { unlocked: true, spiritRoot },
      });
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "character.unlocked",
      payload: { characterId, seed, spiritRoot: spiritRoot.elements },
    });
    return { characterId };
  });
}

type CharacterRecords = RecordsView["characters"][number];

/** Trận thắng cao nhất và lần hạ boss nhanh nhất của một tu sĩ, trong các chế độ có độ khó. */
function bestWins(
  rows: readonly { zoneId: string; mode: string; fastestWin: string | null }[],
): Pick<CharacterRecords, "bestWin" | "fastestBoss"> {
  let bestWin: CharacterRecords["bestWin"] = null;
  let fastestBoss: CharacterRecords["fastestBoss"] = null;
  let top: readonly [number, number] = [-1, -1];
  for (const { zoneId, mode, fastestWin } of rows) {
    const zone = GAME_DATA.zones.find((z) => z.id === zoneId);
    const rank = zone ? runRank(mode, zone.tier) : null;
    if (!zone || rank === null || fastestWin === null) continue;
    // Hai trận cùng bậc thì lấy giới cao hơn.
    if (rank > top[0] || (rank === top[0] && zone.tier > top[1])) {
      top = [rank, zone.tier];
      bestWin = { zoneId, mode };
    }
    const sec = bossKillSec(zone, Number(fastestWin));
    if (!fastestBoss || sec < fastestBoss.sec) fastestBoss = { zoneId, mode, sec };
  }
  return { bestWin, fastestBoss };
}

/** GET /records: tổng hợp từ runs (trừ Tự tạo) và zone_progress. */
export async function getRecords(db: Db): Promise<RecordsView> {
  const [p] = await db.select({ id: players.id }).from(players).where(ownPlayer());
  if (!p) throw new AppError("PLAYER_NOT_FOUND", 404, "Chưa có hồ sơ");
  const rows = await db
    .select({
      characterId: runs.characterId,
      runs: sql<string>`count(*)`,
      wins: sql<string>`count(*) filter (where ${runs.result}->>'status' = 'victory')`,
      kills: sql<string>`coalesce(sum((${runs.result}->>'kills')::int), 0)`,
      bestKills: sql<string>`coalesce(max((${runs.result}->>'kills')::int), 0)`,
      bestLevel: sql<string>`coalesce(max((${runs.result}->>'level')::int), 0)`,
      longestSec: sql<string>`coalesce(max((${runs.result}->>'survivedSec')::float), 0)`,
      playSec: sql<string>`coalesce(sum(coalesce(${runs.result}->>'playSec', ${runs.result}->>'survivedSec')::float), 0)`,
    })
    .from(runs)
    .where(
      and(eq(runs.playerId, p.id), sql`${runs.result} is not null`, sql`${runs.mode} <> 'tu-tao'`),
    )
    .groupBy(runs.characterId);
  // Tách theo giới và chế độ: trận lâu nhất của giới, trận thắng cao nhất và nhanh nhất của tu sĩ.
  const byZone = await db
    .select({
      characterId: runs.characterId,
      zoneId: runs.zoneId,
      mode: runs.mode,
      longestSec: sql<string>`coalesce(max((${runs.result}->>'survivedSec')::float), 0)`,
      fastestWin: sql<
        string | null
      >`min((${runs.result}->>'survivedSec')::float) filter (where ${runs.result}->>'status' = 'victory')`,
    })
    .from(runs)
    .where(
      and(eq(runs.playerId, p.id), sql`${runs.result} is not null`, sql`${runs.mode} <> 'tu-tao'`),
    )
    .groupBy(runs.characterId, runs.zoneId, runs.mode);
  const rec = await playerRecords(db, p.id);
  const zones = await db.select().from(zoneProgress).where(eq(zoneProgress.playerId, p.id));
  const order = new Map(CHARACTERS.map((c, i) => [c.id, i]));
  const zoneOrder = new Map(GAME_DATA.zones.map((z, i) => [z.id, i]));
  const n = (v: string | undefined) => Number(v ?? 0);
  return {
    totals: {
      runs: rows.reduce((s, r) => s + n(r.runs), 0),
      wins: rec.wins,
      kills: rows.reduce((s, r) => s + n(r.kills), 0),
      elitesKilled: rec.elitesKilled,
      playSec: Math.round(rows.reduce((s, r) => s + n(r.playSec), 0)),
      crafts: rec.crafts,
    },
    zones: zones
      .filter((z) => z.mode !== "tu-tao")
      .map((z) => ({
        zoneId: z.zoneId,
        mode: z.mode,
        cleared: z.cleared,
        bestTimeSec: z.bestTimeSec,
        bestKills: z.bestKills,
        longestSec: Math.round(
          Math.max(
            0,
            ...byZone
              .filter((r) => r.zoneId === z.zoneId && r.mode === z.mode)
              .map((r) => n(r.longestSec)),
          ),
        ),
        bestFloor: z.bestFloor,
      }))
      .sort((a, b) => (zoneOrder.get(a.zoneId) ?? 99) - (zoneOrder.get(b.zoneId) ?? 99)),
    characters: rows
      .map((r) => ({
        characterId: r.characterId,
        runs: n(r.runs),
        wins: n(r.wins),
        bestKills: n(r.bestKills),
        bestLevel: n(r.bestLevel),
        longestSec: Math.round(n(r.longestSec)),
        playSec: Math.round(n(r.playSec)),
        ...bestWins(byZone.filter((x) => x.characterId === r.characterId)),
      }))
      .sort((a, b) => (order.get(a.characterId) ?? 99) - (order.get(b.characterId) ?? 99)),
  };
}
