import {
  activeLegendary,
  type Aura,
  auraById,
  type AuraContext,
  auraStep,
  EMPTY_WARDROBE,
  LEGENDARY_LEVEL,
  legendaryStep,
  majorNameAt,
  outfitOf,
  type PhantomDeed,
  phantomsAdvanced,
  phantomStep,
  ROBE_LEVEL,
  robeStep,
  shardsFor,
  type ShardDrop,
  Wardrobe,
  WARDROBE_RULES,
  type WearRequest,
} from "@tt/shared";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { characters, eventLog, players, zoneProgress } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { highestRealmOf, playerRecords, unlockedCharacter, updateCharacter } from "./characters.ts";
import { addCurrency, wallet } from "./inventory.ts";
import { doneDao } from "./meridians.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Đọc cột characters.wardrobe; dữ liệu lạ thì coi như chưa có gì. */
export const wardrobeOf = (stored: unknown): Wardrobe => {
  const r = Wardrobe.safeParse(stored);
  return r.success ? r.data : EMPTY_WARDROBE;
};

const bump = (tx: Tx, p: { id: string; version: number }) =>
  tx
    .update(players)
    .set({ version: p.version + 1 })
    .where(eq(players.id, p.id));

/** POST /characters/:id/wardrobe: mặc, tháo, ẩn hình. Chỉ mặc được đồ đã nhận của đúng tu sĩ. */
export async function wear(db: Db, characterId: string, req: WearRequest): Promise<Wardrobe> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const now = wardrobeOf((await unlockedCharacter(tx, p.id, characterId)).wardrobe);
    const set = outfitOf(characterId);
    const need = (ok: boolean) => {
      if (!ok) throw new AppError("OUTFIT_NOT_OWNED", 409, "Chưa có món ngoại trang này");
    };
    if (req.robe) need(req.robe === set?.robe.id && now.owned.includes(req.robe));
    if (req.weapon) need(req.weapon === set?.weapon.id && now.owned.includes(req.weapon));
    if (req.aura) need(p.auras.includes(req.aura));
    if (req.phantom)
      need(
        set?.phantoms.some((x) => x.id === req.phantom) === true && now.owned.includes(req.phantom),
      );
    const next: Wardrobe = {
      ...now,
      ...(req.robe !== undefined ? { robe: req.robe } : {}),
      ...(req.weapon !== undefined ? { weapon: req.weapon } : {}),
      ...(req.aura !== undefined ? { aura: req.aura } : {}),
      ...(req.phantom !== undefined ? { phantom: req.phantom } : {}),
      ...(req.hideWeapon !== undefined ? { hideWeapon: req.hideWeapon } : {}),
    };
    await updateCharacter(tx, p.id, characterId, { wardrobe: next });
    await bump(tx, p);
    return next;
  });
}

/** POST /characters/:id/wardrobe/claim: nhận pháp y, pháp tướng hoặc đúc vũ khí, xong thì mặc luôn. */
export async function claimOutfit(db: Db, characterId: string, itemId: string): Promise<Wardrobe> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await unlockedCharacter(tx, p.id, characterId);
    const now = wardrobeOf(row.wardrobe);
    const set = outfitOf(characterId);
    const isRobe = itemId === set?.robe.id;
    const phantom = set?.phantoms.find((x) => x.id === itemId);
    if (!set || (!isRobe && !phantom && itemId !== set.weapon.id))
      throw new AppError("BAD_REQUEST", 400, `Tu sĩ này không có ngoại trang "${itemId}"`);
    if (now.owned.includes(itemId)) throw new AppError("OUTFIT_OWNED", 409, "Đã có món này");
    const step = isRobe
      ? robeStep(row.realmLevel, doneDao(row.daoHeart).length)
      : phantom
        ? phantomStep(set, now, itemId)
        : legendaryStep(row.realmLevel, now, itemId);
    if (!step.open)
      throw new AppError(
        "OUTFIT_LOCKED",
        403,
        phantom
          ? "Mở khi có đủ pháp y và vũ khí của bộ"
          : `Mở khi tu sĩ đạt ${majorNameAt(isRobe ? ROBE_LEVEL : LEGENDARY_LEVEL)}`,
      );
    if (!step.ready)
      throw new AppError(
        "OUTFIT_NOT_READY",
        409,
        isRobe
          ? `Cần xong ${step.need} thử thách Đạo tâm (đang có ${step.have})`
          : phantom
            ? `Cần mặc đủ bộ hạ ${step.need} boss (đã hạ ${step.have})`
            : `Cần ${step.need} mảnh (đang có ${step.have})`,
      );
    const { [itemId]: left = 0, ...others } = now.shards;
    const next: Wardrobe = {
      ...now,
      owned: [...now.owned, itemId],
      ...(isRobe
        ? { robe: itemId }
        : phantom
          ? { phantom: itemId }
          : {
              weapon: itemId,
              hideWeapon: false,
              shards:
                left > WARDROBE_RULES.weaponShards
                  ? { ...others, [itemId]: left - WARDROBE_RULES.weaponShards }
                  : others,
            }),
    };
    await updateCharacter(tx, p.id, characterId, { wardrobe: next });
    await bump(tx, p);
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: isRobe ? "outfit.claimed" : phantom ? "phantom.claimed" : "legendary.forged",
      payload: { characterId, itemId },
    });
    return next;
  });
}

async function auraContext(tx: Tx, playerId: string, aura: Aura): Promise<AuraContext> {
  // Đang giữ một kết nối của transaction nên đọc lần lượt; chỉ đọc thứ hào quang này cần.
  const kind = aura.need.kind;
  const chars =
    kind === "daoTam"
      ? await tx
          .select({ done: characters.daoHeart })
          .from(characters)
          .where(eq(characters.playerId, playerId))
      : [];
  return {
    realmLevel: await highestRealmOf(tx, playerId),
    daoTam: chars.reduce((n, c) => n + doneDao(c.done).length, 0),
    towerFloor: kind === "tower" ? (await playerRecords(tx, playerId)).towerFloor : 0,
    zones:
      kind === "zone"
        ? await tx
            .select()
            .from(zoneProgress)
            .where(and(eq(zoneProgress.playerId, playerId), eq(zoneProgress.cleared, true)))
        : [],
    spiritStones: kind === "buy" ? ((await wallet(tx, playerId)).get("linh-thach") ?? 0) : 0,
  };
}

/** POST /auras/:id/claim: nhận hào quang đã đủ điều kiện; loại bán ở Bảo Các thì trừ linh thạch. */
export async function claimAura(db: Db, id: string): Promise<{ auras: string[] }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const aura = auraById(id);
    if (!aura) throw new AppError("BAD_REQUEST", 400, `Không có hào quang "${id}"`);
    if (p.auras.includes(id)) throw new AppError("OUTFIT_OWNED", 409, "Đã có hào quang này");
    const step = auraStep(aura, await auraContext(tx, p.id, aura));
    if (!step.open)
      throw new AppError("OUTFIT_LOCKED", 403, `Mở khi có tu sĩ đạt ${majorNameAt(ROBE_LEVEL)}`);
    if (!step.ready) {
      if (aura.need.kind === "buy")
        throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${step.need} linh thạch`);
      throw new AppError("OUTFIT_NOT_READY", 409, "Chưa đủ điều kiện nhận hào quang này");
    }
    if (aura.need.kind === "buy")
      await addCurrency(tx, p.id, "linh-thach", -aura.need.spiritStones);
    const auras = [...p.auras, id];
    await tx
      .update(players)
      .set({ auras, version: p.version + 1 })
      .where(eq(players.id, p.id));
    await tx.insert(eventLog).values({ playerId: p.id, type: "aura.claimed", payload: { id } });
    return { auras };
  });
}

/**
 * Mảnh vũ khí truyền thuyết sau trận hạ được boss: chỉ rơi khi tu sĩ đã đủ cảnh giới, và dừng khi đã
 * đúc hoặc đã đủ mảnh. Trả kèm tủ đồ mới để ghi lại.
 */
export function dropShards(
  row: { characterId: string; realmLevel: number; wardrobe: unknown },
  mode: string,
  zoneTier: number,
): { drop: ShardDrop; wardrobe: Wardrobe } | null {
  const weapon = outfitOf(row.characterId)?.weapon;
  if (!weapon || row.realmLevel < LEGENDARY_LEVEL) return null;
  const now = wardrobeOf(row.wardrobe);
  if (now.owned.includes(weapon.id)) return null;
  const have = now.shards[weapon.id] ?? 0;
  const qty = Math.min(shardsFor(mode, zoneTier), WARDROBE_RULES.weaponShards - have);
  if (qty <= 0) return null;
  const total = have + qty;
  return {
    drop: { weaponId: weapon.id, qty, total },
    wardrobe: { ...now, shards: { ...now.shards, [weapon.id]: total } },
  };
}

/** Boss hạ được khi mặc đủ bộ tính vào các pháp tướng chưa nhận. Trả kèm tủ đồ mới để ghi lại. */
export function countDeeds(
  row: { characterId: string; wardrobe: unknown },
  mode: string,
): { deeds: PhantomDeed[]; wardrobe: Wardrobe } | null {
  const now = wardrobeOf(row.wardrobe);
  const deeds = phantomsAdvanced(row.characterId, now, mode).map((x) => ({
    id: x.id,
    have: (now.deeds[x.id] ?? 0) + 1,
    need: WARDROBE_RULES.phantomBosses,
  }));
  if (deeds.length === 0) return null;
  return {
    deeds,
    wardrobe: {
      ...now,
      deeds: { ...now.deeds, ...Object.fromEntries(deeds.map((d) => [d.id, d.have])) },
    },
  };
}

export const legendaryOf = (stored: unknown): string | null => activeLegendary(wardrobeOf(stored));
