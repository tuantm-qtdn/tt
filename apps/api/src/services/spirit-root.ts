import {
  CHARACTERS,
  characterElement,
  inheritSpiritRoot,
  Rng,
  rollSpiritRoot,
  SPIRIT_ROOT_REROLLS,
  StoredSpiritRoot,
} from "@tt/shared";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { eventLog, players, runs, type characters } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { unlockedCharacter, updateCharacter } from "./characters.ts";
import { lockPlayer } from "./runs.ts";

/** Linh căn của tu sĩ vừa mở, còn đủ lượt roll lại. Seed kèm mã tu sĩ để mỗi người ra một khác. */
export function newSpiritRoot(seed: string, characterId: string): StoredSpiritRoot {
  const root = rollSpiritRoot(Rng.fromSeed(`${seed}:${characterId}`));
  return { elements: [...root.elements], rerollsLeft: SPIRIT_ROOT_REROLLS };
}

/**
 * Linh căn của một tu sĩ đã mở. Dòng chưa có linh căn riêng (hồ sơ, bản sao lưu từ thời dùng chung)
 * thì suy từ linh căn chung, giữ nguyên hệ số tu vi.
 */
export function spiritRootOf(
  c: Pick<typeof characters.$inferSelect, "characterId" | "spiritRoot">,
  p: Pick<typeof players.$inferSelect, "spiritRoot">,
): StoredSpiritRoot {
  if (c.spiritRoot) return StoredSpiritRoot.parse(c.spiritRoot);
  const shared = StoredSpiritRoot.parse(p.spiritRoot);
  const def = CHARACTERS.find((x) => x.id === c.characterId);
  if (!def) return shared;
  return {
    elements: [...inheritSpiritRoot(shared, characterElement(def)).elements],
    rerollsLeft: shared.rerollsLeft,
  };
}

/** Roll lại linh căn một tu sĩ, tối đa SPIRIT_ROOT_REROLLS lần, chỉ trước trận đầu của tu sĩ đó. */
export async function rerollSpiritRoot(db: Db, characterId: string, seed: string): Promise<void> {
  await db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const c = await unlockedCharacter(tx, p.id, characterId);
    const [played] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(and(eq(runs.playerId, p.id), eq(runs.characterId, characterId)))
      .limit(1);
    if (played)
      throw new AppError(
        "SPIRIT_ROOT_LOCKED",
        409,
        "Tu sĩ này đã vào trận nên không roll lại linh căn được",
      );
    const old = spiritRootOf(c, p);
    if (old.rerollsLeft <= 0)
      throw new AppError("NO_SPIRIT_ROOT_REROLLS", 409, "Đã hết lượt roll lại linh căn");

    const spiritRoot: StoredSpiritRoot = {
      elements: newSpiritRoot(seed, characterId).elements,
      rerollsLeft: old.rerollsLeft - 1,
    };
    await updateCharacter(tx, p.id, characterId, { spiritRoot });
    await tx
      .update(players)
      .set({ version: p.version + 1 })
      .where(eq(players.id, p.id));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "player.spirit_root_rerolled",
      payload: { characterId, seed, from: old.elements, to: spiritRoot.elements },
    });
  });
}
