import { RECIPES } from "../data/alchemy.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import { BREAKTHROUGH_RULES } from "../data/realms.ts";
import type { Realm } from "../data/schema.ts";
import type { Rng } from "./rng.ts";

/** Bậc kế tiếp nếu người chơi đang ở bình cảnh và bậc đó cần đột phá; không thì null. */
export function breakthroughTarget(
  realmLevel: number,
  cultivationExp: number,
  realms: readonly Realm[],
): Realm | null {
  const cur = realms[realmLevel];
  const next = realms[realmLevel + 1];
  if (!cur || !next?.breakthrough) return null;
  return cultivationExp >= cur.expToNext ? next : null;
}

/** Đại cảnh giới kế tiếp cần đột phá tính từ bậc hiện tại (để biết cần đan gì). */
export function nextGate(realmLevel: number, realms: readonly Realm[]): Realm | null {
  return realms.find((r) => r.level > realmLevel && r.breakthrough) ?? null;
}

/** Một viên đan hỗ trợ uống kèm. Mỗi loại chỉ có tác dụng một viên mỗi lần độ kiếp. */
export interface SupportPill {
  readonly code: string;
  readonly quality: QualityId;
}

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 1;
const round = (v: number): number => Math.round(v * 1000) / 1000;

/** Các đan hỗ trợ độ kiếp, theo thứ tự hiện trên màn hình. */
export const TRIBULATION_PILLS = RECIPES.flatMap((r) =>
  r.effect.kind === "tribulation" ? [{ id: r.id, name: r.name, effect: r.effect }] : [],
);

/** Mức hiệu dụng của một viên đan hỗ trợ; mã không phải đan hỗ trợ thì null. */
export function supportValue(
  pill: SupportPill,
): { stat: "chance" | "guard"; value: number } | null {
  const e = TRIBULATION_PILLS.find((p) => p.id === pill.code)?.effect;
  if (!e) return null;
  return {
    stat: e.stat,
    value: Math.min(1, round(e.value + e.perTier * (tierOf(pill.quality) - 1))),
  };
}

function supportTotal(supports: readonly SupportPill[], stat: "chance" | "guard"): number {
  let sum = 0;
  for (const s of supports) {
    const v = supportValue(s);
    if (v?.stat === stat) sum += v.value;
  }
  return Math.min(1, sum);
}

/**
 * Tỉ lệ = gốc theo cảnh giới + 5% mỗi bậc phẩm đan trên Phàm + đan hỗ trợ, tối đa 95% (mục 1.3).
 */
export function breakthroughChance(
  target: Realm,
  pillQuality: QualityId,
  supports: readonly SupportPill[] = [],
): number {
  const base = target.breakthrough?.baseChance ?? 0;
  const r = BREAKTHROUGH_RULES;
  return Math.min(
    r.maxChance,
    round(base + r.pillQualityBonus * (tierOf(pillQuality) - 1) + supportTotal(supports, "chance")),
  );
}

/** Tu vi mất nếu thất bại, và có bị Tâm ma không. */
export function breakthroughRisk(
  target: Realm,
  cultivationExp: number,
  supports: readonly SupportPill[] = [],
): { lostExp: number; heartDemon: boolean } {
  const guard = supportTotal(supports, "guard");
  return {
    lostExp: Math.floor(
      round(cultivationExp * (target.breakthrough?.failExpLoss ?? 0) * (1 - guard)),
    ),
    heartDemon: guard === 0,
  };
}

export interface BreakthroughOutcome {
  readonly success: boolean;
  readonly chance: number;
  readonly realmLevel: number;
  readonly cultivationExp: number;
  readonly lostExp: number;
  /** Buff mới sinh ra (Tâm ma khi thất bại). */
  readonly buffs: readonly { code: string; value: number; minutes: number }[];
}

/**
 * Đột phá đại cảnh giới. Gọi khi `breakthroughTarget` khác null và đã có đan; đan mất dù
 * thành hay bại. Thành công: lên bậc mới, tu vi về 0. Thất bại: mất một phần tu vi, bị Tâm ma
 * (đan hỗ trợ có `guard` thì đỡ).
 */
export function breakthrough(
  rng: Rng,
  state: {
    realmLevel: number;
    cultivationExp: number;
    pillQuality: QualityId;
    supports?: readonly SupportPill[];
  },
  realms: readonly Realm[],
): BreakthroughOutcome {
  const target = breakthroughTarget(state.realmLevel, state.cultivationExp, realms);
  if (!target) throw new RangeError("chưa tới bình cảnh, không đột phá được");
  const chance = breakthroughChance(target, state.pillQuality, state.supports);
  if (rng.chance(chance)) {
    return {
      success: true,
      chance,
      realmLevel: target.level,
      cultivationExp: 0,
      lostExp: 0,
      buffs: [],
    };
  }
  const r = BREAKTHROUGH_RULES;
  const { lostExp, heartDemon } = breakthroughRisk(target, state.cultivationExp, state.supports);
  return {
    success: false,
    chance,
    realmLevel: state.realmLevel,
    cultivationExp: state.cultivationExp - lostExp,
    lostExp,
    buffs: heartDemon
      ? [{ code: r.heartDemon.code, value: r.heartDemon.damagePct, minutes: r.heartDemon.minutes }]
      : [],
  };
}
