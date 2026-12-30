import type { EliteTrait } from "./schema.ts";

interface TowerBossSpec {
  readonly hpMult: number;
  readonly damageMult: number;
  readonly cooldownMult: number;
  readonly traits: readonly EliteTrait[];
  /** Yêu thú thường ra cùng boss. */
  readonly escorts: number;
}

/**
 * Thông Thiên Tháp: 18 trọng ứng với 18 giới theo cấp, mỗi trọng 10 tầng. Diệt hết yêu thú mới lên tầng;
 * tầng 5 có boss, tầng 10 có boss tinh anh. Mọi số ở đây là hệ số nhân lên yêu thú của giới.
 */
export const TOWER = {
  floors: 10,
  bossFloor: 5,
  /** Trần thời gian một lượt leo; quá thêm giờ đánh boss thì tính là rút lui. */
  maxSec: 1800,
  /** Nghỉ giữa hai tầng: linh khí bay về, hồi máu. */
  breakSec: 2.5,
  healPct: 10,
  bossHealPct: 40,
  count: { base: 30, perFloor: 8 },
  perSec: { base: 3, perFloor: 0.4 },
  hpPerFloor: 0.2,
  damagePerFloor: 0.06,
  /**
   * Từ trọng 2 người chơi đã có đồ, công pháp, Linh mạch nên yêu thú tháp trâu hơn giới
   * cùng cấp một chút, bù lại đánh nhẹ hơn vì không có lúc nghỉ giữa các tầng.
   * Trọng 1 dành cho người mới nên giữ nguyên sức của giới.
   */
  upperStages: { hpMult: 1.2, damageMult: 0.9 },
  /** Loại yêu thú mỗi tầng, theo thứ tự yếu tới mạnh của giới (0..4). */
  mixes: [
    [0, 1],
    [0, 1, 2],
    [1, 2],
    [1, 2, 3],
    [0, 1],
    [2, 3],
    [2, 3, 4],
    [0, 3, 4],
    [3, 4],
    [0, 1],
  ],
  boss: {
    hpMult: 0.1,
    damageMult: 0.7,
    cooldownMult: 1,
    traits: [],
    escorts: 30,
  } as TowerBossSpec,
  eliteBoss: {
    hpMult: 0.35,
    damageMult: 1.2,
    cooldownMult: 0.85,
    traits: ["shield"],
    escorts: 40,
  } as TowerBossSpec,
  guardTraits: ["shield"] as readonly EliteTrait[],
  /** Thưởng vượt tầng lần đầu; linh thạch nhân cấp giới. */
  firstClear: {
    normal: { spiritStones: 30, insight: 0 },
    boss: { spiritStones: 120, insight: 2 },
    eliteBoss: { spiritStones: 300, insight: 5 },
  },
} as const;
