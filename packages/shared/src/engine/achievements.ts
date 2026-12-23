import type { AchievementView } from "../contracts/achievements.ts";
import type { CurrencyCode } from "../contracts/common.ts";
import {
  ACHIEVEMENTS,
  type Achievement,
  type AchievementReward,
  type AchievementTier,
} from "../data/achievements.ts";

/** Số bậc đã đạt với tiến độ này. */
export const tiersReached = (a: Achievement, progress: number): number =>
  a.tiers.filter((t) => progress >= t.goal).length;

/** Số bậc đã đạt mà chưa nhận thưởng, cộng mọi thành tựu. */
export function claimableTiers(views: readonly AchievementView[]): number {
  return views.reduce((sum, v) => {
    const a = ACHIEVEMENTS.find((x) => x.id === v.id);
    return a ? sum + Math.max(0, tiersReached(a, v.progress) - v.claimed) : sum;
  }, 0);
}

/** Cộng thưởng của các bậc từ `from` (đã nhận) tới `to` (đạt được). */
export function tierRewards(a: Achievement, from: number, to: number): AchievementReward {
  const out: AchievementReward = {};
  for (const t of a.tiers.slice(from, to)) addReward(out, t.reward);
  return out;
}

/** Cộng `more` vào `into`. */
export function addReward(into: AchievementReward, more: AchievementReward): void {
  for (const [code, n] of Object.entries(more) as [CurrencyCode, number][])
    into[code] = (into[code] ?? 0) + n;
}

export const tierText = (a: Achievement, tier: AchievementTier): string =>
  tier.desc ?? a.desc.replace("{n}", tier.goal.toLocaleString("vi-VN"));

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
/** Tên kèm bậc, ví dụ "Đồ Long II". `tier` đếm từ 1. */
export const achievementTitle = (a: Achievement, tier: number): string =>
  `${a.name} ${ROMAN[tier - 1] ?? tier}`;
