import { type EquippedGear, type GeneratedItem, type InventoryQuery, ItemView } from "@tt/shared";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, eventLog, items } from "../db/schema.ts";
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
      enhanceLevel: v.enhanceLevel,
      main: v.main,
      affixes: v.affixes,
      talent: v.talent,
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
