import { CHARACTERS, characterUnlock } from "@tt/shared";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, eventLog } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer } from "./runs.ts";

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
    const u = characterUnlock(def, { realmLevel: p.realmLevel });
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
