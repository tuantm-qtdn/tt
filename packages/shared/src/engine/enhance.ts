import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type { Rng } from "./rng.ts";

/** Cường hóa +0 đến +20 (mục 1.5). */
export const MAX_ENHANCE = 20;
/** Từ +10 trở lên mỗi lần cường hóa có thể thất bại, tăng 5% mỗi cấp. */
export const ENHANCE_SAFE_BELOW = 10;
export const ENHANCE_FAIL_PER_LEVEL = 0.05;
/** Tinh thiết nhận khi phân giải, theo bậc phẩm 1..7. */
export const SALVAGE_BASE = [1, 2, 4, 8, 16, 32, 64] as const;

const tierOf = (q: QualityId) => QUALITIES.find((x) => x.id === q)?.tier ?? 1;

/** Tỉ lệ thất bại khi cường hóa từ cấp `level` lên `level + 1`. */
export function enhanceFailChance(level: number): number {
  if (level < ENHANCE_SAFE_BELOW) return 0;
  return ENHANCE_FAIL_PER_LEVEL * (level - ENHANCE_SAFE_BELOW + 1);
}

/** Nguyên liệu cho một lần cường hóa từ `level`. Mất khi thất bại, đồ vẫn còn. */
export function enhanceCost(level: number, quality: QualityId) {
  const tier = tierOf(quality);
  return { tinhThiet: (level + 1) * tier, linhThach: 20 * (level + 1) * tier };
}

export function enhance(rng: Rng, level: number): { success: boolean; level: number } {
  if (level >= MAX_ENHANCE) throw new RangeError(`đã +${MAX_ENHANCE}`);
  const success = !rng.chance(enhanceFailChance(level));
  return { success, level: success ? level + 1 : level };
}

/** Tinh thiết nhận khi phân giải: theo phẩm, cộng lại một nửa tinh thiết đã cường hóa. */
export function salvageYield(quality: QualityId, enhanceLevel: number): number {
  const tier = tierOf(quality);
  const base = SALVAGE_BASE[tier - 1] ?? 1;
  let spent = 0;
  for (let l = 0; l < enhanceLevel; l++) spent += enhanceCost(l, quality).tinhThiet;
  return base + Math.floor(spent / 2);
}
