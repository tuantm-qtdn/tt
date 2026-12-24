import {
  FURNACE_RULES,
  furnaceById,
  furnaceCost,
  type FurnaceView,
  ownedFurnaces,
} from "@tt/shared";
import { eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { eventLog, furnaces, players } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { playerRecords } from "./characters.ts";
import { addCurrency, wallet } from "./inventory.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Cấp của từng lô đã nâng. */
export async function furnaceLevelsOf(
  db: Db | Tx,
  playerId: string,
): Promise<Record<string, number>> {
  const rows = await db.select().from(furnaces).where(eq(furnaces.playerId, playerId));
  return Object.fromEntries(rows.map((r) => [r.furnaceId, r.level]));
}

/** Đan lô đang có của người chơi, đúng một lô đang dùng. */
export async function listFurnaces(
  db: Db | Tx,
  p: { id: string; furnaceId: string },
): Promise<FurnaceView[]> {
  return ownedFurnaces(
    (await playerRecords(db, p.id)).clearedZones,
    await furnaceLevelsOf(db, p.id),
    p.furnaceId,
  );
}

async function owned(tx: Tx, p: { id: string; furnaceId: string }, id: string) {
  const def = furnaceById(id);
  if (!def) throw new AppError("BAD_REQUEST", 400, `Không có đan lô "${id}"`);
  const list = await listFurnaces(tx, p);
  const view = list.find((f) => f.id === id);
  if (!view) throw new AppError("NO_FURNACE", 409, `Chưa có ${def.name}`);
  return { def, view, list };
}

/** POST /furnaces/:id/use: chọn lô này để luyện, lô cũ cất đi. */
export async function selectFurnace(db: Db, id: string): Promise<FurnaceView[]> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const { list } = await owned(tx, p, id);
    await tx
      .update(players)
      .set({ furnaceId: id, version: p.version + 1 })
      .where(eq(players.id, p.id));
    return list.map((f) => ({ ...f, active: f.id === id }));
  });
}

/** POST /furnaces/:id/upgrade: lên một cấp, trả bằng linh thạch và tinh thiết, không thất bại. */
export async function upgradeFurnace(
  db: Db,
  id: string,
): Promise<{ furnaceId: string; level: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const { def, view } = await owned(tx, p, id);
    const cost = furnaceCost(def, view.level);
    if (!cost)
      throw new AppError("FURNACE_MAX", 409, `Đan lô đã đạt cấp ${FURNACE_RULES.maxLevel}`);
    const w = await wallet(tx, p.id);
    if ((w.get("tinh-thiet") ?? 0) < cost.tinhThiet || (w.get("linh-thach") ?? 0) < cost.linhThach)
      throw new AppError(
        "NOT_ENOUGH_CURRENCY",
        409,
        `Cần ${cost.linhThach} linh thạch và ${cost.tinhThiet} tinh thiết`,
      );
    await addCurrency(tx, p.id, "linh-thach", -cost.linhThach);
    await addCurrency(tx, p.id, "tinh-thiet", -cost.tinhThiet);
    const level = view.level + 1;
    await tx
      .insert(furnaces)
      .values({ playerId: p.id, furnaceId: id, level })
      .onConflictDoUpdate({ target: [furnaces.playerId, furnaces.furnaceId], set: { level } });
    await tx
      .update(players)
      .set({ version: p.version + 1 })
      .where(eq(players.id, p.id));
    await tx
      .insert(eventLog)
      .values({ playerId: p.id, type: "furnace.upgraded", payload: { id, to: level, cost } });
    return { furnaceId: id, level };
  });
}
