import type { RunResult } from "../../contracts/run.ts";
import { RUN_REWARDS } from "../../data/run-rewards.ts";
import type { Zone } from "../../data/schema.ts";
import { SPIRIT_ROOTS } from "../../data/spirit-roots.ts";
import type { Rng } from "../rng.ts";

export interface RewardContext {
  readonly zone: Zone;
  /** Số hệ của linh căn người chơi (1..5). */
  readonly spiritRootElements: number;
  /** Tổng bonus tu vi từ tâm pháp, đan; 0.2 nghĩa là +20%. */
  readonly cultivationBonus: number;
}

export interface RunRewards {
  readonly cultivationExp: number;
  readonly spiritStones: number;
  readonly insight: number;
}

/**
 * Phần thưởng lâu dài của một trận (mục 1.3, 1.8). Server gọi với seed của trận, nên gửi lại
 * cùng kết quả luôn ra cùng phần thưởng. Kết quả phải qua validateRunResult trước.
 */
export function computeRunRewards(
  rng: Rng,
  result: RunResult,
  ctx: RewardContext,
  rules = RUN_REWARDS,
): RunRewards {
  const root = SPIRIT_ROOTS.find((r) => r.elements === ctx.spiritRootElements);
  if (!root) throw new RangeError(`linh căn ${ctx.spiritRootElements} hệ không có trong dữ liệu`);

  const minutes = Math.min(result.survivedSec, ctx.zone.durationSec) / 60;
  const victory = result.status === "victory";
  const c = rules.cultivation;
  const cultivationBase =
    c.perMinute * minutes +
    c.perElite * result.elitesKilled +
    c.perBoss * (result.bossKilled ? 1 : 0);
  const cultivationExp = Math.floor(
    cultivationBase * ctx.zone.tier * root.cultivationMultiplier * (1 + ctx.cultivationBonus),
  );

  const s = rules.spiritStones;
  const fromKills =
    result.kills * s.perKill * ctx.zone.tier * rng.float(1 - s.spread, 1 + s.spread);
  const spiritStones =
    Math.floor(fromKills) + (victory ? rules.completion.spiritStones * ctx.zone.tier : 0);

  const insight =
    Math.floor(rules.insight.perMinute * minutes) + (victory ? rules.completion.insight : 0);

  return { cultivationExp, spiritStones, insight };
}
