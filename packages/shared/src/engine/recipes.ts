import { RECIPE_DROP, RECIPE_FIND, RECIPES } from "../data/alchemy.ts";
import type { Rng } from "./rng.ts";

/** Đan phương đang biết: loại mở sẵn cùng những cái đã tìm được. */
export const knownRecipes = (found: readonly string[]): string[] =>
  RECIPES.filter((r) => RECIPE_FIND[r.id] === undefined || found.includes(r.id)).map((r) => r.id);

/** Đan phương chưa biết mà giới cấp này có thể ra. */
export const unknownRecipes = (known: readonly string[], zoneTier: number): string[] =>
  Object.entries(RECIPE_FIND)
    .filter(([id, tier]) => tier <= zoneTier && !known.includes(id))
    .map(([id]) => id);

const roll = (rng: Rng, known: readonly string[], zoneTier: number, chance: number) => {
  const pool = unknownRecipes(known, zoneTier);
  return pool.length > 0 && rng.chance(chance) ? rng.pick(pool) : null;
};

/** Đan phương boss rơi, không bao giờ trùng cái đã biết. */
export const bossRecipe = (
  rng: Rng,
  known: readonly string[],
  zoneTier: number,
  firstClear: boolean,
): string | null => roll(rng, known, zoneTier, firstClear ? 1 : RECIPE_DROP.boss);

/** Đan phương ra thêm khi mở `times` rương dược. */
export function chestRecipes(
  rng: Rng,
  known: readonly string[],
  zoneTier: number,
  times: number,
): string[] {
  const got: string[] = [];
  for (let i = 0; i < times; i++) {
    const id = roll(rng, [...known, ...got], zoneTier, RECIPE_DROP.chest);
    if (id) got.push(id);
  }
  return got;
}
