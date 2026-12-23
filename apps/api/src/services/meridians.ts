import { GAME_DATA, meridianBlocker, meridianPoints, meridianTree } from "@tt/shared";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import { characters, eventLog } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

const Opened = z.array(z.string());
export const openedMeridians = (raw: unknown): string[] => {
  const r = Opened.safeParse(raw);
  return r.success ? r.data : [];
};

/** Thử thách Đạo tâm đã xong, lưu trong characters.dao_heart dạng { id: thời điểm }. */
export const doneDao = (raw: unknown): string[] =>
  raw && typeof raw === "object" && !Array.isArray(raw) ? Object.keys(raw) : [];

export async function characterMeridians(
  tx: Db | Tx,
  playerId: string,
  characterId: string,
): Promise<string[]> {
  const [c] = await tx
    .select({ meridians: characters.meridians })
    .from(characters)
    .where(and(eq(characters.playerId, playerId), eq(characters.characterId, characterId)));
  return openedMeridians(c?.meridians);
}

/** POST /characters/:id/meridians: mở một huyệt bằng điểm thông thạo. */
export async function openMeridian(
  db: Db,
  characterId: string,
  nodeId: string,
): Promise<{ characterId: string; opened: string[]; pointsLeft: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const [c] = await tx
      .select()
      .from(characters)
      .where(and(eq(characters.playerId, p.id), eq(characters.characterId, characterId)));
    if (!c) throw new AppError("BAD_REQUEST", 400, `Không có tu sĩ "${characterId}"`);
    if (!c.unlocked) throw new AppError("CHARACTER_LOCKED", 403, "Tu sĩ này chưa mở khóa");
    const node = meridianTree(characterId, GAME_DATA).find((n) => n.id === nodeId);
    if (!node) throw new AppError("BAD_REQUEST", 400, `Không có huyệt "${nodeId}"`);
    const opened = openedMeridians(c.meridians);
    const exp = Number(c.masteryExp);
    const points = meridianPoints(characterId, exp, opened, GAME_DATA);
    const block = meridianBlocker(node, opened, points);
    if (block === "OPEN") throw new AppError("MERIDIAN_OPEN", 409, "Huyệt này đã mở");
    if (block === "LOCKED")
      throw new AppError("MERIDIAN_LOCKED", 409, "Phải mở huyệt trước trên đường kinh");
    if (block === "POINTS")
      throw new AppError("NOT_ENOUGH_POINTS", 409, `Cần ${node.cost} điểm thông thạo`);
    const next = [...opened, nodeId];
    await tx
      .update(characters)
      .set({ meridians: next })
      .where(and(eq(characters.playerId, p.id), eq(characters.characterId, characterId)));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "meridian.opened",
      payload: { characterId, nodeId, cost: node.cost },
    });
    return { characterId, opened: next, pointsLeft: points - node.cost };
  });
}
