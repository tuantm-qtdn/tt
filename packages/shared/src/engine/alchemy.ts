import { ALCHEMY_RULES, RECIPES } from "../data/alchemy.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type { Recipe } from "../data/schema.ts";
import type { FurnaceBonus } from "./furnaces.ts";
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

/** Tỉ lệ thành công (mục 1.7), kẹp 5% đến 95%. Màn Luyện đan và server cùng gọi hàm này. */
export function craftChance(recipe: Recipe, level: number, furnace: FurnaceBonus): number {
  const r = ALCHEMY_RULES;
  const raw = recipe.baseChance + r.perLevel * (level - recipe.level) + furnace.chance;
  return Math.min(r.maxChance, Math.max(r.minChance, Math.round(raw * 1000) / 1000));
}

/** Cơ hội lên một bậc phẩm. */
export const qualityUpChance = (furnace: FurnaceBonus): number =>
  ALCHEMY_RULES.qualityUpChance + furnace.qualityUp;

/** Phẩm đan ra trước khi roll lên bậc: phẩm thảo dược thấp nhất. */
export function basePillQuality(herbQualities: readonly QualityId[]): QualityId {
  return qualityAt(Math.min(...herbQualities.map(tierOf)));
}

/**
 * Phẩm thảo dược nên bỏ vào: ra đan phẩm cao nhất luyện được, và không phí cây phẩm cao hơn mức đó vì
 * phẩm đan theo cây thấp nhất. Có loại không phẩm nào đủ số cho một mẻ thì trả null.
 */
export function bestHerbs(
  recipe: Recipe,
  owned: (herb: string, quality: QualityId) => number,
): Record<string, QualityId> | null {
  const enough = recipe.herbs.map((h) => ({
    herb: h.herb,
    qualities: QUALITIES.filter((x) => owned(h.herb, x.id) >= h.qty),
  }));
  const reach = Math.min(...enough.map((e) => e.qualities.at(-1)?.tier ?? 0));
  if (reach < 1) return null;
  const pick: Record<string, QualityId> = {};
  for (const e of enough) {
    const low = e.qualities.find((x) => x.tier >= reach);
    if (low) pick[e.herb] = low.id;
  }
  return pick;
}

export const craftExp = (recipe: Recipe): number =>
  ALCHEMY_RULES.exp.base + ALCHEMY_RULES.exp.perRecipeLevel * recipe.level;

/** Viên có đan văn nằm riêng một dòng trong kho: mã đan phương cộng đuôi này. */
const PATTERN_SUFFIX = "-dan-van";

export const canPattern = (recipe: Recipe): boolean =>
  recipe.effect.kind === "cultivation" || recipe.effect.kind === "buff";

export const pillCode = (recipeId: string, pattern: boolean): string =>
  pattern ? recipeId + PATTERN_SUFFIX : recipeId;

/** Đọc một mã trong kho chồng: đan của phương nào, có đan văn không; không phải đan thì null. */
export function pillOf(code: string): { recipe: Recipe; pattern: boolean; power: number } | null {
  const pattern = code.endsWith(PATTERN_SUFFIX);
  const id = pattern ? code.slice(0, -PATTERN_SUFFIX.length) : code;
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe || (pattern && !canPattern(recipe))) return null;
  return { recipe, pattern, power: pattern ? ALCHEMY_RULES.pattern.power : 1 };
}

/** Phẩm nhận được khi ghép thảo dược; null là đã phẩm cao nhất. */
export const fusedQuality = (quality: QualityId): QualityId | null =>
  tierOf(quality) < QUALITIES.length ? qualityAt(tierOf(quality) + 1) : null;

export interface CraftInput {
  readonly recipe: Recipe;
  /** Phẩm chọn cho từng thảo dược của đan phương. */
  readonly herbQualities: Readonly<Record<string, QualityId>>;
  readonly furnace: FurnaceBonus;
  readonly alchemyExp: number;
  readonly times: number;
}

export interface CraftOutcome {
  /** Đan luyện được, gộp theo phẩm và đan văn. */
  readonly pills: readonly { quality: QualityId; qty: number; pattern: boolean }[];
  readonly succeeded: number;
  readonly failed: number;
  readonly expGained: number;
  readonly levelBefore: number;
  readonly levelAfter: number;
}

/** Luyện `times` mẻ. Mỗi mẻ: roll thành công, lên phẩm, đan văn; thất bại vẫn có kinh nghiệm. */
export function craft(rng: Rng, input: CraftInput): CraftOutcome {
  const qs = input.recipe.herbs.map((h) => {
    const q = input.herbQualities[h.herb];
    if (!q) throw new RangeError(`thiếu phẩm cho thảo dược "${h.herb}"`);
    return q;
  });
  const base = basePillQuality(qs);
  const levelBefore = alchemyLevel(input.alchemyExp);
  let exp = input.alchemyExp;
  const out = new Map<string, { quality: QualityId; qty: number; pattern: boolean }>();
  let succeeded = 0;
  for (let i = 0; i < input.times; i++) {
    const level = alchemyLevel(exp);
    if (rng.chance(craftChance(input.recipe, level, input.furnace))) {
      const up = rng.chance(qualityUpChance(input.furnace));
      const quality = up ? qualityAt(tierOf(base) + 1) : base;
      const pattern = canPattern(input.recipe) && rng.chance(ALCHEMY_RULES.pattern.chance);
      const key = `${quality}|${pattern}`;
      const pile = out.get(key) ?? { quality, qty: 0, pattern };
      pile.qty++;
      out.set(key, pile);
      succeeded++;
    }
    exp += craftExp(input.recipe);
  }
  return {
    pills: [...out.values()],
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

/** Tu vi một viên tu vi đan cộng: % của tu vi cần ở bậc hiện tại (không quá mức tối đa của loại đan) × phẩm × đan văn × hiệu quả đan độc. */
export function pillCultivation(
  effect: { readonly pct: number; readonly max: number },
  quality: QualityId,
  expToNext: number,
  toxicity: number,
  power = 1,
): number {
  const mult = QUALITIES.find((q) => q.id === quality)?.statMultiplier ?? 1;
  return Math.floor(
    Math.min((expToNext * effect.pct) / 100, effect.max) * mult * power * pillEfficiency(toxicity),
  );
}

/** Giá trị buff của một viên buff đan theo phẩm và đan văn. */
export function pillBuffValue(value: number, quality: QualityId, power = 1): number {
  const mult = QUALITIES.find((q) => q.id === quality)?.statMultiplier ?? 1;
  return Math.round(value * mult * power * 10) / 10;
}
