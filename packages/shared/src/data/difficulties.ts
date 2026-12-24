import type { ModeRules, RunMode } from "../contracts/runs.ts";

/** Một bậc độ khó của giới (sau Lịch luyện). Phá đảo bậc trước ở giới nào thì mở bậc sau ở giới đó. */
export interface Difficulty {
  readonly mode: RunMode;
  readonly name: string;
  readonly desc: string;
  readonly rules: Partial<ModeRules>;
  /** Thưởng một lần khi phá đảo lần đầu ở mỗi giới, nhân cấp giới. */
  readonly firstClear: { readonly insight: number; readonly spiritStones: number };
}

/**
 * Bốn bậc độ khó xếp từ dễ tới khó. Tâm ma có từ trước nên giữ mã cũ: hồ sơ đã phá đảo Tâm ma thì
 * mở luôn bậc kế. Số nhân chọn bằng bot, kiểm tra ở apps/web/test/balance.
 * Mỗi bậc cần sức nhân vật (sát thương × sinh lực) khoảng gấp đôi bậc ngay trước.
 * Tu vi nhân nhiều hơn các thưởng khác để cày giới cũ bằng độ khó cao lợi hơn đánh lại Lịch luyện.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  {
    mode: "tam-ma",
    name: "Tâm ma",
    desc: "Yêu thú trâu, đau, nhanh và đông hơn, thưởng gấp rưỡi.",
    rules: {
      hpMult: 1.5,
      damageMult: 1.3,
      speedMult: 1.05,
      densityMult: 1.2,
      rewardMult: 1.5,
      cultivationMult: 1.6,
      lootLuck: 5,
      itemLevelBonus: 1,
    },
    firstClear: { insight: 10, spiritStones: 500 },
  },
  {
    mode: "tuyet-dia",
    name: "Tuyệt địa",
    desc: "Bầy đông hơn, mỗi đợt tinh anh thêm một con.",
    rules: {
      hpMult: 2.4,
      damageMult: 1.6,
      speedMult: 1.1,
      densityMult: 1.4,
      eliteExtra: 1,
      rewardMult: 1.9,
      cultivationMult: 2.1,
      lootLuck: 10,
      itemLevelBonus: 2,
    },
    firstClear: { insight: 20, spiritStones: 1000 },
  },
  {
    mode: "thien-phat",
    name: "Thiên phạt",
    desc: "Yêu thú nhanh hơn, boss ra đòn dồn dập.",
    rules: {
      hpMult: 3.6,
      damageMult: 2,
      speedMult: 1.16,
      densityMult: 1.6,
      eliteExtra: 1,
      bossCooldownMult: 0.8,
      rewardMult: 2.4,
      cultivationMult: 2.7,
      lootLuck: 15,
      itemLevelBonus: 3,
    },
    firstClear: { insight: 35, spiritStones: 2000 },
  },
  {
    mode: "hon-don",
    name: "Hỗn Độn",
    desc: "Bậc cao nhất: mọi thứ cùng khó, đồ rơi gần bằng giới kế tiếp.",
    rules: {
      hpMult: 6,
      damageMult: 2.5,
      speedMult: 1.22,
      densityMult: 1.85,
      eliteExtra: 2,
      bossCooldownMult: 0.7,
      rewardMult: 3,
      cultivationMult: 3.4,
      lootLuck: 20,
      itemLevelBonus: 4,
    },
    firstClear: { insight: 60, spiritStones: 4000 },
  },
];

export const difficultyOf = (mode: string): Difficulty | undefined =>
  DIFFICULTIES.find((d) => d.mode === mode);

/** Bậc độ khó của giới này đã mở chưa: bậc ngay trước, hoặc chính nó hay bậc cao hơn, đã phá đảo. */
export function difficultyUnlocked(
  mode: string,
  zoneId: string,
  progress: readonly { zoneId: string; mode: string; cleared: boolean }[],
): boolean {
  const i = DIFFICULTIES.findIndex((d) => d.mode === mode);
  if (i < 0) return true;
  const enough = ["thuong", ...DIFFICULTIES.map((d) => d.mode as string)].slice(i);
  return progress.some((p) => p.cleared && p.zoneId === zoneId && enough.includes(p.mode));
}
