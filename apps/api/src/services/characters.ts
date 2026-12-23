import { CHARACTERS, characterUnlock, type UnlockContext } from "@tt/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, eventLog, runs, zoneProgress } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Thành tích tích lũy dùng cho điều kiện mở khóa tu sĩ (mục 1.8b). */
export async function playerRecords(
  db: Db | Tx,
  playerId: string,
): Promise<{ elitesKilled: number; wins: number; crafts: number; clearedZones: string[] }> {
  const [r] = await db
    .select({
      elites: sql<string>`coalesce(sum((${runs.result}->>'elitesKilled')::int), 0)`,
      wins: sql<string>`count(*) filter (where ${runs.result}->>'status' = 'victory')`,
    })
    .from(runs)
    .where(eq(runs.playerId, playerId));
  const [c] = await db
    .select({
      crafts: sql<string>`coalesce(sum(coalesce((${eventLog.payload}->'req'->>'times')::int, 1)), 0)`,
    })
    .from(eventLog)
    .where(and(eq(eventLog.playerId, playerId), eq(eventLog.type, "alchemy.crafted")));
  const zones = await db
    .selectDistinct({ zoneId: zoneProgress.zoneId })
    .from(zoneProgress)
    .where(and(eq(zoneProgress.playerId, playerId), eq(zoneProgress.cleared, true)));
  return {
    elitesKilled: Number(r?.elites ?? 0),
    wins: Number(r?.wins ?? 0),
    crafts: Number(c?.crafts ?? 0),
    clearedZones: zones.map((z) => z.zoneId),
  };
}

/** POST /characters/:id/unlock: mở khóa tu sĩ khi đủ điều kiện (mục 1.8b). */
export async function unlockCharacter(
  db: Db,
  characterId: string,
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
    const ctx: UnlockContext = { realmLevel: p.realmLevel, ...(await playerRecords(tx, p.id)) };
    const u = characterUnlock(def, ctx);
    if (!u.met) throw new AppError("UNLOCK_NOT_MET", 409, `Chưa đủ điều kiện: ${u.text}`);
    await tx
      .insert(characters)
      .values({ playerId: p.id, characterId, unlocked: true })
      .onConflictDoUpdate({
        target: [characters.playerId, characters.characterId],
        set: { unlocked: true },
      });
    await tx
      .insert(eventLog)
      .values({ playerId: p.id, type: "character.unlocked", payload: { characterId } });
    return { characterId };
  });
}
