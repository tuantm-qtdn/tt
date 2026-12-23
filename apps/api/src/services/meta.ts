import { GAME_DATA, metaBlocker, metaCost, type OwnedMeta } from "@tt/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, metaUpgrades } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

export async function ownedMeta(db: Db | Tx, playerId: string): Promise<OwnedMeta[]> {
  const rows = await db.select().from(metaUpgrades).where(eq(metaUpgrades.playerId, playerId));
  const order = new Map(GAME_DATA.metaNodes.map((m, i) => [m.id, i]));
  return rows
    .filter((r) => r.level > 0)
    .map((r) => ({ nodeId: r.nodeId, level: r.level }))
    .sort((a, b) => (order.get(a.nodeId) ?? 0) - (order.get(b.nodeId) ?? 0));
}

/** POST /meta/upgrade: lên một cấp nút Linh mạch, trừ linh thạch. */
export async function upgradeMeta(
  db: Db,
  nodeId: string,
): Promise<{ nodeId: string; level: number; cost: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const node = GAME_DATA.metaNodes.find((m) => m.id === nodeId);
    if (!node) throw new AppError("BAD_REQUEST", 400, `Không có nút Linh mạch "${nodeId}"`);
    const owned = await ownedMeta(tx, p.id);
    const block = metaBlocker(node, owned);
    if (block === "MAX") throw new AppError("META_MAX", 409, "Nút này đã tối đa");
    if (block === "LOCKED")
      throw new AppError("META_LOCKED", 409, "Chưa mở nút trước của nhánh này");
    const level = owned.find((o) => o.nodeId === nodeId)?.level ?? 0;
    const cost = metaCost(node, level);
    const [paid] = await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} - ${cost}` })
      .where(
        and(
          eq(currencies.playerId, p.id),
          eq(currencies.code, "linh-thach"),
          sql`${currencies.amount} >= ${cost}`,
        ),
      )
      .returning();
    if (!paid) throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${cost} linh thạch`);
    await tx
      .insert(metaUpgrades)
      .values({ playerId: p.id, nodeId, level: level + 1 })
      .onConflictDoUpdate({
        target: [metaUpgrades.playerId, metaUpgrades.nodeId],
        set: { level: level + 1 },
      });
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "meta.upgraded",
      payload: { nodeId, from: level, to: level + 1, cost },
    });
    return { nodeId, level: level + 1, cost };
  });
}
