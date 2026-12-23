import { ALCHEMY_RULES, FURNACES } from "../data/alchemy.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type { Recipe } from "../data/schema.ts";
import type { Rng } from "./rng.ts";

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 1;
const qualityAt = (tier: number): QualityId =>
  (QUALITIES[Math.min(QUALITIES.length, Math.max(1, tier)) - 1] ?? QUALITIES[0]).id;

/** Kinh nghiệm cộng dồn để đạt cấp Đan thuật `level` (cấp 1 là 0). */
export function alchemyExpFor(level: number): number {
  return (ALCHEMY_RULES.levelExp * (level - 1) * level) / 2;
}

/** Cấp Đan thuật từ tổng kinh nghiệm. */
export function alchemyLevel(exp: number): number {
  let level = 1;
  while (level < ALCHEMY_RULES.maxLevel && exp >= alchemyExpFor(level + 1)) level++;
  return level;
}

export const furnaceOf = (quality: QualityId) =>
  FURNACES[tierOf(quality) - 1] ?? FURNACES[0] ?? { tier: 1, name: "", chance: 0, qualityUp: 0 };

/** Tỉ lệ thành công (mục 1.7), kẹp 5% đến 95%. Màn Luyện đan và server cùng gọi hàm này. */
export function craftChance(recipe: Recipe, level: number, furnace: QualityId): number {
  const r = ALCHEMY_RULES;
  const raw = recipe.baseChance + r.perLevel * (level - recipe.level) + furnaceOf(furnace).chance;
  return Math.min(r.maxChance, Math.max(r.minChance, Math.round(raw * 1000) / 1000));
}

/** Cơ hội lên một bậc phẩm. */
export const qualityUpChance = (furnace: QualityId): number =>
  ALCHEMY_RULES.qualityUpChance + furnaceOf(furnace).qualityUp;

/** Phẩm đan ra trước khi roll lên bậc: phẩm thảo dược thấp nhất. */
export function basePillQuality(herbQualities: readonly QualityId[]): QualityId {
  return qualityAt(Math.min(...herbQualities.map(tierOf)));
}

export const craftExp = (recipe: Recipe): number =>
  ALCHEMY_RULES.exp.base + ALCHEMY_RULES.exp.perRecipeLevel * recipe.level;

export interface CraftInput {
  readonly recipe: Recipe;
  /** Phẩm chọn cho từng thảo dược của đan phương. */
  readonly herbQualities: Readonly<Record<string, QualityId>>;
  readonly furnace: QualityId;
  readonly alchemyExp: number;
  readonly times: number;
}

export interface CraftOutcome {
  /** Đan luyện được, gộp theo phẩm. */
  readonly pills: readonly { quality: QualityId; qty: number }[];
  readonly succeeded: number;
  readonly failed: number;
  readonly expGained: number;
  readonly levelBefore: number;
  readonly levelAfter: number;
}

/** Luyện `times` mẻ. Mỗi mẻ: roll thành công, rồi roll lên phẩm; thất bại vẫn có kinh nghiệm. */
export function craft(rng: Rng, input: CraftInput): CraftOutcome {
  const qs = input.recipe.herbs.map((h) => {
    const q = input.herbQualities[h.herb];
    if (!q) throw new RangeError(`thiếu phẩm cho thảo dược "${h.herb}"`);
    return q;
  });
  const base = basePillQuality(qs);
  const levelBefore = alchemyLevel(input.alchemyExp);
  let exp = input.alchemyExp;
  const out = new Map<QualityId, number>();
  let succeeded = 0;
  for (let i = 0; i < input.times; i++) {
    const level = alchemyLevel(exp);
    if (rng.chance(craftChance(input.recipe, level, input.furnace))) {
      const up = rng.chance(qualityUpChance(input.furnace));
      const q = up ? qualityAt(tierOf(base) + 1) : base;
      out.set(q, (out.get(q) ?? 0) + 1);
      succeeded++;
    }
    exp += craftExp(input.recipe);
  }
  return {
    pills: [...out].map(([quality, qty]) => ({ quality, qty })),
    succeeded,
    failed: input.times - succeeded,
    expGained: exp - input.alchemyExp,
    levelBefore,
    levelAfter: alchemyLevel(exp),
  };
}

/** Hiệu quả đan theo đan độc hiện có (mục 1.7). */
export function pillEfficiency(toxicity: number): number {
  const t = ALCHEMY_RULES.toxicity;
  const over = Math.max(0, toxicity - t.threshold);
  return Math.max(t.minEfficiency, 1 - over * t.penaltyPerPoint);
}

export const pillToxicity = (quality: QualityId): number =>
  ALCHEMY_RULES.toxicity.perPill * tierOf(quality);

/** Tu vi một viên tu vi đan cộng: % của tu vi cần ở bậc hiện tại × phẩm × hiệu quả đan độc. */
export function pillCultivation(
  pct: number,
  quality: QualityId,
  expToNext: number,
  toxicity: number,
): number {
  const mult = QUALITIES.find((q) => q.id === quality)?.statMultiplier ?? 1;
  return Math.floor(((expToNext * pct) / 100) * mult * pillEfficiency(toxicity));
}

/** Giá trị buff của một viên buff đan theo phẩm. */
export function pillBuffValue(value: number, quality: QualityId): number {
  const mult = QUALITIES.find((q) => q.id === quality)?.statMultiplier ?? 1;
  return Math.round(value * mult * 10) / 10;
}
