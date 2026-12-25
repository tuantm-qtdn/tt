import type { Wardrobe } from "../contracts/wardrobe.ts";
import { DIFFICULTIES } from "../data/difficulties.ts";
import { REALMS } from "../data/realms.ts";
import {
  type Cosmetic,
  COSMETIC_REALMS,
  cosmeticById,
  type CosmeticKind,
  legendaryById,
  type Outfit,
  OUTFIT_TIERS,
  outfitsOf,
  outfitWith,
  type Phantom,
  WARDROBE_RULES,
} from "../data/wardrobe.ts";
import { ZONES } from "../data/zones.ts";

/**
 * Ngoại trang nhận theo hai bước: đạt cảnh giới thì mở, mở rồi còn phải xong điều kiện riêng mới nhận.
 * `open` là đã mở, `have`/`need` là tiến độ điều kiện, `ready` là nhận được ngay.
 */
export interface UnlockStep {
  readonly open: boolean;
  readonly have: number;
  readonly need: number;
  readonly ready: boolean;
}

const step = (open: boolean, have: number, need: number): UnlockStep => ({
  open,
  have: Math.min(have, need),
  need,
  ready: open && have >= need,
});

const firstLevel = (major: string): number => {
  const r = REALMS.find((x) => x.major === major);
  if (!r) throw new RangeError(`không có cảnh giới "${major}"`);
  return r.level;
};
/**
 * Cấp cảnh giới mở pháp y và vũ khí truyền thuyết của bộ. Vũ khí có nơi săn riêng thì còn phải vào được
 * giới đó, để không báo "đã mở" khi chưa kiếm được mảnh nào.
 */
export const outfitLevels = (set: Pick<Outfit, "tier" | "weapon">) => {
  const t = OUTFIT_TIERS[set.tier];
  const hunt = ZONES.find((z) => z.id === set.weapon.huntZone)?.unlockRealm ?? 0;
  return { robe: firstLevel(t.robeRealm), weapon: Math.max(firstLevel(t.weaponRealm), hunt) };
};
/** Cấp cảnh giới mở hào quang, cánh, vệt chân. */
export const cosmeticLevel = (kind: CosmeticKind): number => firstLevel(COSMETIC_REALMS[kind]);
/** Tên cấp cảnh giới của một mốc mở; mốc nằm ở tầng 1 thì chỉ gọi tên đại cảnh giới. */
export const unlockNameAt = (level: number): string => {
  const r = REALMS[level];
  if (!r) return "";
  return REALMS[level - 1]?.major === r.major ? r.name : r.majorName;
};

/** `daoTam` là số thử thách Đạo tâm tu sĩ này đã xong. */
export const robeStep = (set: Outfit, realmLevel: number, daoTam: number): UnlockStep =>
  step(realmLevel >= outfitLevels(set).robe, daoTam, OUTFIT_TIERS[set.tier].robeDaoTam);

export const legendaryStep = (
  set: Outfit,
  realmLevel: number,
  wardrobe: Pick<Wardrobe, "shards">,
): UnlockStep =>
  step(
    realmLevel >= outfitLevels(set).weapon,
    wardrobe.shards[set.weapon.id] ?? 0,
    OUTFIT_TIERS[set.tier].weaponShards,
  );

/** Số mảnh để đúc vũ khí này. */
export const shardsToForge = (weaponId: string): number =>
  OUTFIT_TIERS[outfitWith(weaponId)?.tier ?? 1].weaponShards;

const wearsSet = (set: Outfit | undefined, w: Pick<Wardrobe, "robe" | "weapon">): boolean =>
  set !== undefined && w.robe === set.robe.id && w.weapon === set.weapon.id;

/** Có đủ pháp y và vũ khí của bộ thì pháp tướng mở. */
export const phantomStep = (
  set: Outfit,
  wardrobe: Pick<Wardrobe, "owned" | "deeds">,
  phantomId: string,
): UnlockStep =>
  step(
    [set.robe.id, set.weapon.id].every((x) => wardrobe.owned.includes(x)),
    wardrobe.deeds[phantomId] ?? 0,
    WARDROBE_RULES.phantomBosses,
  );

/** Các pháp tướng được tính thêm một boss khi hạ boss ở `mode` với đồ đang mặc. */
export function phantomsAdvanced(
  characterId: string,
  w: Pick<Wardrobe, "robe" | "weapon" | "owned" | "deeds">,
  mode: string,
): readonly Phantom[] {
  const set = outfitsOf(characterId).find((o) => wearsSet(o, w));
  if (!set) return [];
  const modes = DIFFICULTIES.map((d) => d.mode as string);
  const at = modes.indexOf(mode);
  return set.phantoms.filter((p) => {
    const s = phantomStep(set, w, p.id);
    return at >= modes.indexOf(p.from) && at >= 0 && s.open && !s.ready && !w.owned.includes(p.id);
  });
}

/** Tiến độ chung để xét điều kiện hào quang, cánh, vệt chân. */
export interface CosmeticContext {
  /** Cảnh giới cao nhất trong các tu sĩ đã mở. */
  readonly realmLevel: number;
  /** Tổng thử thách Đạo tâm đã xong của mọi tu sĩ. */
  readonly daoTam: number;
  readonly towerFloor: number;
  readonly zones: readonly { zoneId: string; mode: string; cleared: boolean }[];
  readonly spiritStones: number;
}

export function cosmeticStep(item: Cosmetic, ctx: CosmeticContext): UnlockStep {
  const open = ctx.realmLevel >= cosmeticLevel(item.kind);
  const n = item.need;
  switch (n.kind) {
    case "daoTam":
      return step(open, ctx.daoTam, n.count);
    case "tower":
      return step(open, ctx.towerFloor, n.floor);
    case "zone": {
      const modes = DIFFICULTIES.map((d) => d.mode as string);
      const enough = modes.slice(modes.indexOf(n.from));
      const done = ctx.zones.some(
        (z) => z.cleared && z.zoneId === n.zoneId && enough.includes(z.mode),
      );
      return step(open, done ? 1 : 0, 1);
    }
    case "buy":
      return step(open, ctx.spiritStones, n.spiritStones);
  }
}

/** Số mảnh vũ khí truyền thuyết khi hạ boss của giới cấp `tier`; 0 là chế độ không rơi. */
export function shardsFor(mode: string, tier: number): number {
  const i = DIFFICULTIES.findIndex((d) => d.mode === mode);
  const base = WARDROBE_RULES.shardsByDifficulty[i];
  return base === undefined ? 0 : base + Math.floor((tier - 1) / WARDROBE_RULES.tiersPerExtraShard);
}

/**
 * Bộ mà boss trận này rơi mảnh vũ khí: phải đủ cảnh giới, chưa đúc và chưa đủ mảnh. Ở nơi săn của một
 * vũ khí thì mảnh của vũ khí đó được ưu tiên.
 */
export function shardTarget(
  characterId: string,
  realmLevel: number,
  w: Pick<Wardrobe, "owned" | "shards">,
  mode: string,
  zoneId: string,
): Outfit | undefined {
  const modes = DIFFICULTIES.map((d) => d.mode as string);
  const open = outfitsOf(characterId).filter((o) => {
    const s = legendaryStep(o, realmLevel, w);
    return (
      s.open &&
      !s.ready &&
      !w.owned.includes(o.weapon.id) &&
      modes.indexOf(mode) >= modes.indexOf(OUTFIT_TIERS[o.tier].shardsFrom) &&
      (o.weapon.huntZone ?? zoneId) === zoneId
    );
  });
  return open.find((o) => o.weapon.huntZone) ?? open[0];
}

/** Mã vũ khí truyền thuyết đang có tác dụng, kể cả khi ẩn hình. */
export const activeLegendary = (w: Pick<Wardrobe, "weapon" | "owned">): string | null =>
  w.weapon && w.owned.includes(w.weapon) && legendaryById(w.weapon) ? w.weapon : null;

/** Hình của tu sĩ khi mặc ngoại trang. */
export interface Look {
  /** Mã bộ của pháp y và của vũ khí đang hiện; null là hình gốc. Hai món có thể khác bộ. */
  readonly robe: string | null;
  readonly weapon: string | null;
  /** Mã pháp tướng; null khi không bật hoặc chưa mặc đủ bộ của nó. */
  readonly phantom: string | null;
  readonly aura: string | null;
  readonly wing: string | null;
  readonly trail: string | null;
}
export const PLAIN_LOOK: Look = {
  robe: null,
  weapon: null,
  phantom: null,
  aura: null,
  wing: null,
  trail: null,
};

export function lookOf(
  characterId: string,
  w: Pick<Wardrobe, "robe" | "weapon" | "aura" | "phantom" | "wing" | "trail" | "hideWeapon">,
): Look {
  const sets = outfitsOf(characterId);
  const phantomSet = sets.find((o) => o.phantoms.some((p) => p.id === w.phantom));
  const shared = (id: string | null, kind: CosmeticKind) =>
    id !== null && cosmeticById(id)?.kind === kind ? id : null;
  return {
    robe: sets.find((o) => o.robe.id === w.robe)?.id ?? null,
    weapon: w.hideWeapon ? null : (sets.find((o) => o.weapon.id === w.weapon)?.id ?? null),
    phantom: wearsSet(phantomSet, w) ? w.phantom : null,
    aura: shared(w.aura, "aura"),
    wing: shared(w.wing, "wing"),
    trail: shared(w.trail, "trail"),
  };
}
