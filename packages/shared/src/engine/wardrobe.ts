import type { Wardrobe } from "../contracts/wardrobe.ts";
import { DIFFICULTIES } from "../data/difficulties.ts";
import { REALMS } from "../data/realms.ts";
import {
  type Aura,
  legendaryById,
  type Outfit,
  outfitOf,
  type Phantom,
  WARDROBE_RULES,
} from "../data/wardrobe.ts";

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
/** Cấp cảnh giới mở pháp y (và hào quang), mở vũ khí truyền thuyết. */
export const ROBE_LEVEL = firstLevel(WARDROBE_RULES.robeRealm);
export const LEGENDARY_LEVEL = firstLevel(WARDROBE_RULES.weaponRealm);
export const majorNameAt = (level: number): string => REALMS[level]?.majorName ?? "";

/** `daoTam` là số thử thách Đạo tâm tu sĩ này đã xong. */
export const robeStep = (realmLevel: number, daoTam: number): UnlockStep =>
  step(realmLevel >= ROBE_LEVEL, daoTam, WARDROBE_RULES.robeDaoTam);

export const legendaryStep = (
  realmLevel: number,
  wardrobe: Pick<Wardrobe, "shards">,
  weaponId: string,
): UnlockStep =>
  step(realmLevel >= LEGENDARY_LEVEL, wardrobe.shards[weaponId] ?? 0, WARDROBE_RULES.weaponShards);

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
  const set = outfitOf(characterId);
  if (!set || !wearsSet(set, w)) return [];
  const modes = DIFFICULTIES.map((d) => d.mode as string);
  const at = modes.indexOf(mode);
  return set.phantoms.filter((p) => {
    const s = phantomStep(set, w, p.id);
    return at >= modes.indexOf(p.from) && at >= 0 && s.open && !s.ready && !w.owned.includes(p.id);
  });
}

export interface AuraContext {
  /** Cảnh giới cao nhất trong các tu sĩ đã mở. */
  readonly realmLevel: number;
  /** Tổng thử thách Đạo tâm đã xong của mọi tu sĩ. */
  readonly daoTam: number;
  readonly towerFloor: number;
  readonly zones: readonly { zoneId: string; mode: string; cleared: boolean }[];
  readonly spiritStones: number;
}

export function auraStep(aura: Aura, ctx: AuraContext): UnlockStep {
  const open = ctx.realmLevel >= ROBE_LEVEL;
  const n = aura.need;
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

/** Mã vũ khí truyền thuyết đang có tác dụng, kể cả khi ẩn hình. */
export const activeLegendary = (w: Pick<Wardrobe, "weapon" | "owned">): string | null =>
  w.weapon && w.owned.includes(w.weapon) && legendaryById(w.weapon) ? w.weapon : null;

/** Hình của tu sĩ khi mặc ngoại trang. */
export interface Look {
  readonly robe: boolean;
  readonly weapon: boolean;
  /** Mã pháp tướng; null khi không bật hoặc chưa mặc đủ bộ. */
  readonly phantom: string | null;
  readonly aura: string | null;
}
export const PLAIN_LOOK: Look = { robe: false, weapon: false, phantom: null, aura: null };

export function lookOf(
  characterId: string,
  w: Pick<Wardrobe, "robe" | "weapon" | "aura" | "phantom" | "hideWeapon">,
): Look {
  const o: Outfit | undefined = outfitOf(characterId);
  const robe = o !== undefined && w.robe === o.robe.id;
  const weapon = o !== undefined && w.weapon === o.weapon.id;
  const phantom = o?.phantoms.find((p) => p.id === w.phantom);
  return {
    robe,
    weapon: weapon && !w.hideWeapon,
    phantom: wearsSet(o, w) ? (phantom?.id ?? null) : null,
    aura: w.aura,
  };
}
