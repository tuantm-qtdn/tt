import type { GameData } from "../data/index.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type {
  ElementId,
  GearStat,
  SecretEffect,
  Technique,
  TechniqueKind,
} from "../data/schema.ts";
import { TECHNIQUE_RULES } from "../data/techniques.ts";

/** Một công pháp đã học và đang lắp. */
export interface EquippedTechnique {
  readonly techniqueId: string;
  readonly quality: QualityId;
  /** Tầng 1..9. */
  readonly layer: number;
}

/** Bí thuật đã nhân tầng, phẩm, cùng hệ; `passive` mang cấp bị động lúc vào trận. */
export type ResolvedSecret =
  | Exclude<SecretEffect, { kind: "passive" }>
  | { readonly kind: "passive"; readonly passive: string; readonly level: number };

export interface TechniqueEffects {
  readonly stats: Partial<Record<GearStat, number>>;
  /** % tu vi nhận sau trận. */
  readonly expPct: number;
  /** % sát thương cho thần thông theo hệ. */
  readonly elementDamage: Partial<Record<ElementId, number>>;
  /** Thần thông riêng vào bảng lên cấp. */
  readonly poolSkills: readonly string[];
  readonly secrets: readonly ResolvedSecret[];
}

/** Bí tịch nằm trong kho chồng (stacks) với mã `bi-tich-<mã công pháp>`. */
export const SCROLL_PREFIX = "bi-tich-";
export const scrollCode = (techniqueId: string): string => `${SCROLL_PREFIX}${techniqueId}`;
export const scrollTechnique = (code: string): string | null =>
  code.startsWith(SCROLL_PREFIX) ? code.slice(SCROLL_PREFIX.length) : null;

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 1;

/** Cảnh giới tối thiểu để học công pháp phẩm này. */
export function techniqueMinRealm(quality: QualityId): number {
  return TECHNIQUE_RULES.minRealmByTier[tierOf(quality) - 1] ?? 0;
}

export const canLearnTechnique = (realmLevel: number, quality: QualityId): boolean =>
  realmLevel >= techniqueMinRealm(quality);

/** Ngộ đạo điểm để lên từ `layer` lên `layer + 1`. */
export function techniqueLayerCost(layer: number, quality: QualityId): number {
  const { base, growth } = TECHNIQUE_RULES.layerCost;
  return Math.round(base * growth ** (layer - 1) * tierOf(quality));
}

/** Hệ số hiệu quả: phẩm × (1 + 12% mỗi tầng trên 1) × (1.2 nếu cùng hệ linh căn). */
export function techniqueMultiplier(
  layer: number,
  quality: QualityId,
  sameElement: boolean,
): number {
  const q = QUALITIES.find((x) => x.id === quality);
  if (!q) throw new RangeError(`không có phẩm "${quality}"`);
  if (layer < 1 || layer > TECHNIQUE_RULES.maxLayer)
    throw new RangeError(`tầng ${layer} không hợp lệ`);
  return (
    q.statMultiplier *
    (1 + TECHNIQUE_RULES.layerBonus * (layer - 1)) *
    (sameElement ? 1 + TECHNIQUE_RULES.sameElementBonus : 1)
  );
}

/** Mỗi loại lắp tối đa bao nhiêu ô. Trả lỗi đầu tiên tìm thấy, null là hợp lệ. */
export function checkTechniqueSlots(
  equipped: readonly { kind: TechniqueKind; techniqueId: string }[],
): string | null {
  const count: Partial<Record<TechniqueKind, number>> = {};
  const seen = new Set<string>();
  for (const e of equipped) {
    if (seen.has(e.techniqueId)) return `công pháp "${e.techniqueId}" lắp hai lần`;
    seen.add(e.techniqueId);
    count[e.kind] = (count[e.kind] ?? 0) + 1;
    if ((count[e.kind] ?? 0) > TECHNIQUE_RULES.slots[e.kind])
      return `${e.kind} chỉ có ${TECHNIQUE_RULES.slots[e.kind]} ô`;
  }
  return null;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function resolveSecret(s: SecretEffect, mult: number, layer: number): ResolvedSecret {
  switch (s.kind) {
    case "lowHpMight":
      return { ...s, value: r2(s.value * mult) };
    case "healPerKills":
      return { ...s, value: r2(s.value * mult) };
    case "revive":
      return { ...s, hpPct: Math.min(100, r2(s.hpPct * mult)) };
    case "passive":
      return {
        kind: "passive",
        passive: s.passive,
        level: TECHNIQUE_RULES.passiveLevelByLayer[layer - 1] ?? 1,
      };
  }
}

/** Tổng hiệu ứng các công pháp đang lắp (mục 1.6). */
export function techniqueEffects(
  equipped: readonly EquippedTechnique[],
  spiritRoot: readonly ElementId[],
  data: Pick<GameData, "techniques">,
): TechniqueEffects {
  const stats: Partial<Record<GearStat, number>> = {};
  const elementDamage: Partial<Record<ElementId, number>> = {};
  const poolSkills: string[] = [];
  const secrets: ResolvedSecret[] = [];
  let expPct = 0;
  for (const e of equipped) {
    const t: Technique | undefined = data.techniques.find((x) => x.id === e.techniqueId);
    if (!t) throw new RangeError(`không có công pháp "${e.techniqueId}"`);
    const mult = techniqueMultiplier(e.layer, e.quality, spiritRoot.includes(t.element));
    for (const [k, v] of Object.entries(t.stats) as [GearStat, number][])
      stats[k] = r2((stats[k] ?? 0) + v * mult);
    if (t.expPct) expPct = r2(expPct + t.expPct * mult);
    if (t.elementDamage)
      elementDamage[t.element] = r2((elementDamage[t.element] ?? 0) + t.elementDamage * mult);
    if (
      t.skill &&
      tierOf(e.quality) >= TECHNIQUE_RULES.skillFromTier &&
      !poolSkills.includes(t.skill)
    )
      poolSkills.push(t.skill);
    if (t.secret) secrets.push(resolveSecret(t.secret, mult, e.layer));
  }
  return { stats, expPct, elementDamage, poolSkills, secrets };
}
