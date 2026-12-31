import {
  GAME_DATA,
  isTowerNode,
  metaBlocker,
  metaCost,
  metaNodeSpent,
  metaSpent,
  type OwnedMeta,
  TOWER_NODES,
  towerNodeBlocker,
  towerTreeSpent,
} from "@tt/shared";
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, metaUpgrades } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Mã nút Tháp đồ: lưu chung bảng với Linh mạch, phân biệt bằng mã. */
const TOWER_IDS = TOWER_NODES.map((n) => n.id);

const ownedNodes = (db: Db | Tx, playerId: string) =>
  db.select().from(metaUpgrades).where(eq(metaUpgrades.playerId, playerId));

/** Tháp đồ đã nâng. */
export async function ownedTower(db: Db | Tx, playerId: string): Promise<OwnedMeta[]> {
  return (await ownedNodes(db, playerId))
    .filter((r) => r.level > 0 && isTowerNode(r.nodeId))
    .map((r) => ({ nodeId: r.nodeId, level: r.level }))
    .sort((a, b) => TOWER_IDS.indexOf(a.nodeId) - TOWER_IDS.indexOf(b.nodeId));
}

/** Linh mạch đã mua. */
export async function ownedMeta(db: Db | Tx, playerId: string): Promise<OwnedMeta[]> {
  const rows = await ownedNodes(db, playerId);
  const order = new Map(GAME_DATA.metaNodes.map((m, i) => [m.id, i]));
  return rows
    .filter((r) => r.level > 0 && !isTowerNode(r.nodeId))
    .map((r) => ({ nodeId: r.nodeId, level: r.level, spent: r.spent }))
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
    const block = metaBlocker(node, owned, GAME_DATA);
    if (block === "MAX") throw new AppError("META_MAX", 409, "Nút này đã tối đa");
    if (block === "LOCKED")
      throw new AppError("META_LOCKED", 409, "Chưa mở nút trước của nhánh này");
    if (block === "EXCLUSIVE")
      throw new AppError("META_EXCLUSIVE", 409, "Chỉ chọn được một Đạo quả, Tẩy tủy để đổi");
    const had = owned.find((o) => o.nodeId === nodeId);
    const level = had?.level ?? 0;
    const cost = metaCost(node, level);
    const spent = (had ? metaNodeSpent(had) : 0) + cost;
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
      .values({ playerId: p.id, nodeId, level: level + 1, spent })
      .onConflictDoUpdate({
        target: [metaUpgrades.playerId, metaUpgrades.nodeId],
        set: { level: level + 1, spent },
      });
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "meta.upgraded",
      payload: { nodeId, from: level, to: level + 1, cost },
    });
    return { nodeId, level: level + 1, cost };
  });
}

/** POST /meta/reset (Tẩy tủy): xóa hết cấp Linh mạch, trả lại toàn bộ linh thạch đã tiêu. */
export async function resetMeta(db: Db): Promise<{ refunded: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const owned = await ownedMeta(tx, p.id);
    const refunded = metaSpent(owned);
    if (refunded === 0) return { refunded };
    await tx
      .delete(metaUpgrades)
      .where(and(eq(metaUpgrades.playerId, p.id), notInArray(metaUpgrades.nodeId, TOWER_IDS)));
    await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} + ${refunded}` })
      .where(and(eq(currencies.playerId, p.id), eq(currencies.code, "linh-thach")));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "meta.reset",
      payload: { refunded, levels: Object.fromEntries(owned.map((o) => [o.nodeId, o.level])) },
    });
    return { refunded };
  });
}

/** POST /tower/upgrade: lên một cấp nút Tháp đồ, trừ Tháp ấn. */
export async function upgradeTower(
  db: Db,
  nodeId: string,
): Promise<{ nodeId: string; level: number; cost: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const node = TOWER_NODES.find((n) => n.id === nodeId);
    if (!node) throw new AppError("BAD_REQUEST", 400, `Không có nút Tháp đồ "${nodeId}"`);
    const owned = await ownedTower(tx, p.id);
    const block = towerNodeBlocker(node, owned);
    if (block === "MAX") throw new AppError("META_MAX", 409, "Nút này đã tối đa");
    if (block === "LOCKED") throw new AppError("META_LOCKED", 409, "Chưa mở nút trước");
    const from = owned.find((o) => o.nodeId === nodeId)?.level ?? 0;
    const cost = metaCost(node, from);
    const [paid] = await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} - ${cost}` })
      .where(
        and(
          eq(currencies.playerId, p.id),
          eq(currencies.code, "thap-an"),
          sql`${currencies.amount} >= ${cost}`,
        ),
      )
      .returning();
    if (!paid) throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${cost} Tháp ấn`);
    const level = from + 1;
    await tx
      .insert(metaUpgrades)
      .values({ playerId: p.id, nodeId, level })
      .onConflictDoUpdate({
        target: [metaUpgrades.playerId, metaUpgrades.nodeId],
        set: { level },
      });
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "tower.upgraded",
      payload: { nodeId, from, to: level, cost },
    });
    return { nodeId, level, cost };
  });
}

/** POST /tower/reset: xóa hết Tháp đồ, trả lại đủ Tháp ấn. */
export async function resetTower(db: Db): Promise<{ refunded: number }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const refunded = towerTreeSpent(await ownedTower(tx, p.id));
    if (refunded === 0) return { refunded };
    await tx
      .delete(metaUpgrades)
      .where(and(eq(metaUpgrades.playerId, p.id), inArray(metaUpgrades.nodeId, TOWER_IDS)));
    await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} + ${refunded}` })
      .where(and(eq(currencies.playerId, p.id), eq(currencies.code, "thap-an")));
    await tx
      .insert(eventLog)
      .values({ playerId: p.id, type: "tower.reset", payload: { refunded } });
    return { refunded };
  });
}
