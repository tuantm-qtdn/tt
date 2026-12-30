import type { ModeRules, RunMode } from "../contracts/runs.ts";
import { modeDamageMult, modeHpMult } from "./ladder.ts";
import { RUN_REWARDS } from "./run-rewards.ts";
import type { Zone } from "./schema.ts";
import { ZONE_LADDER } from "./zones.ts";

/** Một bậc độ khó của giới (sau Lịch luyện). Cách mở: xem difficultyUnlocked. */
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
 * mở luôn bậc kế. Máu và sát thương theo thang chung ở ladder.ts.
 * Giới quyết định rơi món gì, độ khó quyết định phẩm (lootLuck, minQuality) và nâng cấp đồ: khoảng cấp mỗi bậc cao thêm đúng một giới, để giới cuối ở độ khó cao vẫn còn đồ mạnh hơn mà lên tiếp.
 * Tu vi nhân nhiều hơn các thưởng khác để cày giới cũ bằng độ khó cao lợi hơn đánh lại Lịch luyện.
 */
export const DIFFICULTIES: readonly Difficulty[] = [
  {
    mode: "tam-ma",
    name: "Tâm ma",
    desc: "Yêu thú trâu, đau, nhanh và đông hơn, thưởng gấp rưỡi.",
    rules: {
      hpMult: modeHpMult(1),
      damageMult: modeDamageMult(1),
      speedMult: 1.05,
      densityMult: 1.2,
      rewardMult: 1.5,
      cultivationMult: 1.6,
      lootLuck: 12,
      itemLevelBonus: 1 * RUN_REWARDS.gear.itemLevelPerTier,
    },
    firstClear: { insight: 10, spiritStones: 500 },
  },
  {
    mode: "tuyet-dia",
    name: "Tuyệt địa",
    desc: "Bầy đông hơn, mỗi đợt tinh anh thêm một con.",
    rules: {
      hpMult: modeHpMult(2),
      damageMult: modeDamageMult(2),
      speedMult: 1.1,
      densityMult: 1.4,
      eliteExtra: 1,
      rewardMult: 1.9,
      cultivationMult: 2.1,
      lootLuck: 24,
      minQuality: "linh",
      itemLevelBonus: 2 * RUN_REWARDS.gear.itemLevelPerTier,
    },
    firstClear: { insight: 20, spiritStones: 1000 },
  },
  {
    mode: "thien-phat",
    name: "Thiên phạt",
    desc: "Yêu thú nhanh hơn, boss ra đòn dồn dập.",
    rules: {
      hpMult: modeHpMult(3),
      damageMult: modeDamageMult(3),
      speedMult: 1.16,
      densityMult: 1.6,
      eliteExtra: 1,
      bossCooldownMult: 0.8,
      bossExtraElements: 1,
      rewardMult: 2.4,
      cultivationMult: 2.7,
      lootLuck: 36,
      minQuality: "linh",
      itemLevelBonus: 3 * RUN_REWARDS.gear.itemLevelPerTier,
    },
    firstClear: { insight: 35, spiritStones: 2000 },
  },
  {
    mode: "hon-don",
    name: "Hỗn Độn",
    desc: "Bậc cao nhất: mọi thứ cùng khó, đồ rơi gần bằng giới kế tiếp.",
    rules: {
      hpMult: modeHpMult(4),
      damageMult: modeDamageMult(4),
      speedMult: 1.22,
      densityMult: 1.85,
      eliteExtra: 2,
      bossCooldownMult: 0.7,
      bossExtraElements: 1,
      rewardMult: 3,
      cultivationMult: 3.4,
      lootLuck: 48,
      minQuality: "huyen",
      itemLevelBonus: 4 * RUN_REWARDS.gear.itemLevelPerTier,
    },
    firstClear: { insight: 60, spiritStones: 4000 },
  },
];

export const difficultyOf = (mode: string): Difficulty | undefined =>
  DIFFICULTIES.find((d) => d.mode === mode);

type Progress = readonly { zoneId: string; mode: string; cleared: boolean }[];

const MODE_RANK = ["thuong", ...DIFFICULTIES.map((d) => d.mode as string)];

/**
 * Bậc trận: cấp giới cộng độ khó, nên hai trận cùng bậc khó ngang nhau (data/ladder.ts). Null với chế độ
 * không có độ khó.
 */
export const runRank = (mode: string, zoneTier: number): number | null => {
  const step = MODE_RANK.indexOf(mode);
  return step < 0 ? null : zoneTier + step;
};

/** Số giây hạ boss của một trận thắng: boss luôn ra đúng lúc hết giờ của giới. */
export const bossKillSec = (zone: Zone, survivedSec: number): number =>
  Math.max(0, Math.round(survivedSec - zone.boss.atSec));

/**
 * Giới đã mở ở độ khó này chưa; chế độ không có độ khó (Vô tận, Tự tạo) tính như Lịch luyện.
 * Phá đảo một giới (độ khó nào cũng được) thì mở Lịch luyện ở giới kế. Độ khó thì mỗi giới leo riêng:
 * phá đảo độ khó X ở giới nào thì mở X+1 ở đúng giới đó. Phá được chỗ khó hơn thì chỗ dễ hơn cũng mở,
 * nên bậc đã phá đảo không bao giờ bị khóa lại. Không xét cảnh giới.
 */
export function difficultyUnlocked(mode: string, zoneId: string, progress: Progress): boolean {
  const at = ZONE_LADDER.findIndex((z) => z.id === zoneId);
  if (at < 0) return false;
  const rank = Math.max(0, MODE_RANK.indexOf(mode));
  if (at === 0 && rank === 0) return true;
  return progress.some((p) => {
    const won = MODE_RANK.indexOf(p.mode);
    if (!p.cleared || won < 0) return false;
    const from = ZONE_LADDER.findIndex((z) => z.id === p.zoneId);
    return rank === 0 ? from >= 0 && from >= at - 1 : from === at && won >= rank - 1;
  });
}

/** Giới đã vào được chưa, ở bậc dễ nhất. */
export const zoneUnlocked = (zoneId: string, progress: Progress): boolean =>
  difficultyUnlocked("thuong", zoneId, progress);

/** Giới ngay trước trên thang; null với giới đầu. */
export const zoneBefore = (zoneId: string): Zone | null =>
  ZONE_LADDER[ZONE_LADDER.findIndex((z) => z.id === zoneId) - 1] ?? null;
