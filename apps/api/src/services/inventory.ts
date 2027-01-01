import {
  type EnhanceResult,
  type EquippedGear,
  type GeneratedItem,
  type InventoryQuery,
  ItemView,
  MAX_ENHANCE,
  QUALITIES,
  Rng,
  type SalvageRequest,
  type SalvageResult,
  enhance,
  enhanceCost,
  salvageYield,
} from "@tt/shared";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, currencies, eventLog, items } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

type Row = typeof items.$inferSelect;

export function toItemView(r: Row): ItemView {
  return ItemView.parse({
    id: r.id,
    templateId: r.templateId,
    slot: r.slot,
    quality: r.quality,
    itemLevel: r.itemLevel,
    enhanceLevel: r.enhanceLevel,
    main: r.main,
    affixes: r.affixes,
    talent: r.talent,
    element: r.element,
    equippedBy: r.equippedBy,
    locked: r.locked,
  });
}

/** Đồ tu sĩ đang mặc, dạng computeStats cần. */
export async function equippedGear(
  tx: Tx | Db,
  playerId: string,
  characterId: string,
): Promise<EquippedGear[]> {
  const rows = await tx
    .select()
    .from(items)
    .where(and(eq(items.playerId, playerId), eq(items.equippedBy, characterId)));
  return rows.map((r) => {
    const v = toItemView(r);
    return {
      templateId: v.templateId,
      quality: v.quality,
      enhanceLevel: v.enhanceLevel,
      main: v.main,
      affixes: v.affixes,
      talent: v.talent,
      element: v.element,
    };
  });
}

/** Cho đồ rơi vào túi. */
export async function addItems(
  tx: Tx,
  playerId: string,
  drops: readonly GeneratedItem[],
): Promise<ItemView[]> {
  if (drops.length === 0) return [];
  const rows = await tx
    .insert(items)
    .values(
      drops.map((d) => ({
        playerId,
        templateId: d.templateId,
        slot: d.slot,
        quality: d.quality,
        itemLevel: d.itemLevel,
        main: d.main,
        affixes: d.affixes,
        talent: d.talent,
        element: d.element,
      })),
    )
    .returning();
  return rows.map(toItemView);
}

export async function listInventory(db: Db, q: InventoryQuery): Promise<ItemView[]> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const rows = await tx
      .select()
      .from(items)
      .where(
        and(
          eq(items.playerId, p.id),
          q.slot ? eq(items.slot, q.slot) : undefined,
          q.quality ? eq(items.quality, q.quality) : undefined,
        ),
      )
      .orderBy(desc(items.createdAt));
    return rows.map(toItemView);
  });
}

async function ownItem(tx: Tx, playerId: string, itemId: string): Promise<Row> {
  const [row] = await tx
    .select()
    .from(items)
    .where(and(eq(items.id, itemId), eq(items.playerId, playerId)))
    .for("update");
  if (!row) throw new AppError("ITEM_NOT_FOUND", 404, "Không có món đồ này");
  return row;
}

async function unlockedCharacter(tx: Tx, playerId: string, characterId: string) {
  const [ch] = await tx
    .select()
    .from(characters)
    .where(and(eq(characters.playerId, playerId), eq(characters.characterId, characterId)));
  if (!ch?.unlocked) throw new AppError("CHARACTER_LOCKED", 403, "Tu sĩ này chưa mở khóa");
}

/** Mặc đồ cho một tu sĩ; món đang mặc cùng nhóm về túi. Một món chỉ một tu sĩ mặc. */
export async function equip(db: Db, characterId: string, itemId: string): Promise<ItemView[]> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    await unlockedCharacter(tx, p.id, characterId);
    const item = await ownItem(tx, p.id, itemId);
    if (item.equippedBy && item.equippedBy !== characterId)
      throw new AppError("ITEM_IN_USE", 409, "Món này tu sĩ khác đang mặc");
    if (item.equippedBy !== characterId) {
      await tx
        .update(items)
        .set({ equippedBy: null })
        .where(
          and(
            eq(items.playerId, p.id),
            eq(items.equippedBy, characterId),
            eq(items.slot, item.slot),
          ),
        );
      await tx.update(items).set({ equippedBy: characterId }).where(eq(items.id, item.id));
      await tx.insert(eventLog).values({
        playerId: p.id,
        type: "item.equipped",
        payload: { itemId, characterId, slot: item.slot },
      });
    }
    return characterGear(tx, p.id, characterId);
  });
}

export async function unequip(db: Db, characterId: string, slot: string): Promise<ItemView[]> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    await unlockedCharacter(tx, p.id, characterId);
    await tx
      .update(items)
      .set({ equippedBy: null })
      .where(
        and(eq(items.playerId, p.id), eq(items.equippedBy, characterId), eq(items.slot, slot)),
      );
    return characterGear(tx, p.id, characterId);
  });
}

export async function setLocked(db: Db, itemId: string, locked: boolean): Promise<ItemView> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    await ownItem(tx, p.id, itemId);
    const [row] = await tx.update(items).set({ locked }).where(eq(items.id, itemId)).returning();
    if (!row) throw new AppError("ITEM_NOT_FOUND", 404, "Không có món đồ này");
    return toItemView(row);
  });
}

async function characterGear(tx: Tx, playerId: string, characterId: string) {
  const rows = await tx
    .select()
    .from(items)
    .where(and(eq(items.playerId, playerId), eq(items.equippedBy, characterId)));
  return rows.map(toItemView);
}

export async function wallet(tx: Tx, playerId: string) {
  const rows = await tx
    .select()
    .from(currencies)
    .where(eq(currencies.playerId, playerId))
    .for("update");
  return new Map(rows.map((r) => [r.code, Number(r.amount)]));
}

export async function addCurrency(tx: Tx, playerId: string, code: string, delta: number) {
  if (delta === 0) return;
  await tx
    .update(currencies)
    .set({ amount: sql`${currencies.amount} + ${delta}` })
    .where(and(eq(currencies.playerId, playerId), eq(currencies.code, code)));
}

/** POST /items/:id/enhance (mục 1.5). Thất bại mất nguyên liệu, không mất đồ. */
export async function enhanceItem(db: Db, itemId: string, seed: string): Promise<EnhanceResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const item = await ownItem(tx, p.id, itemId);
    if (item.locked) throw new AppError("ITEM_LOCKED", 409, "Đồ đang khóa, mở khóa trước");
    if (item.enhanceLevel >= MAX_ENHANCE)
      throw new AppError("MAX_ENHANCE", 409, `Đã cường hóa tối đa +${MAX_ENHANCE}`);
    const view = toItemView(item);
    const cost = enhanceCost(item.enhanceLevel, view.quality);
    const w = await wallet(tx, p.id);
    if ((w.get("tinh-thiet") ?? 0) < cost.tinhThiet || (w.get("linh-thach") ?? 0) < cost.linhThach)
      throw new AppError(
        "NOT_ENOUGH_CURRENCY",
        409,
        `Cần ${cost.tinhThiet} tinh thiết và ${cost.linhThach} linh thạch`,
      );
    await addCurrency(tx, p.id, "tinh-thiet", -cost.tinhThiet);
    await addCurrency(tx, p.id, "linh-thach", -cost.linhThach);
    const out = enhance(Rng.fromSeed(seed), item.enhanceLevel);
    const [row] = await tx
      .update(items)
      .set({ enhanceLevel: out.level })
      .where(eq(items.id, item.id))
      .returning();
    if (!row) throw new AppError("ITEM_NOT_FOUND", 404, "Không có món đồ này");
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: out.success ? "item.enhanced" : "item.enhance_failed",
      payload: { itemId, from: item.enhanceLevel, to: out.level, cost, seed },
    });
    return { success: out.success, item: toItemView(row), cost };
  });
}

/**
 * POST /items/salvage: phân giải ra Tinh thiết. Theo danh sách id thì đồ khóa hoặc đang mặc báo
 * lỗi; theo phẩm thì bỏ qua chúng.
 */
export async function salvage(db: Db, req: SalvageRequest): Promise<SalvageResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    let rows: Row[];
    if (req.ids) {
      rows = await tx
        .select()
        .from(items)
        .where(and(eq(items.playerId, p.id), inArray(items.id, req.ids)))
        .for("update");
      if (rows.length !== new Set(req.ids).size)
        throw new AppError("ITEM_NOT_FOUND", 404, "Có món đồ không tồn tại");
      if (rows.some((r) => r.locked))
        throw new AppError("ITEM_LOCKED", 409, "Có món đang khóa, mở khóa trước");
      if (rows.some((r) => r.equippedBy))
        throw new AppError("ITEM_EQUIPPED", 409, "Có món đang mặc, tháo ra trước");
    } else {
      const tier = QUALITIES.find((q) => q.id === req.belowQuality)?.tier ?? 0;
      const below = QUALITIES.filter((q) => q.tier < tier).map((q) => q.id);
      rows =
        below.length === 0
          ? []
          : await tx
              .select()
              .from(items)
              .where(
                and(
                  eq(items.playerId, p.id),
                  inArray(items.quality, below),
                  eq(items.locked, false),
                  isNull(items.equippedBy),
                ),
              )
              .for("update");
    }
    const tinhThiet = rows.reduce(
      (sum, r) => sum + salvageYield(toItemView(r).quality, r.enhanceLevel),
      0,
    );
    if (rows.length > 0) {
      await tx.delete(items).where(
        inArray(
          items.id,
          rows.map((r) => r.id),
        ),
      );
      await addCurrency(tx, p.id, "tinh-thiet", tinhThiet);
      await tx.insert(eventLog).values({
        playerId: p.id,
        type: "item.salvaged",
        payload: { count: rows.length, tinhThiet },
      });
    }
    return { salvaged: rows.length, tinhThiet };
  });
}
