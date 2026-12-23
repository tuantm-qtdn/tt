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

/** Tỉ lệ = gốc theo cảnh giới + 5% mỗi bậc phẩm đan trên Phàm, tối đa 95% (mục 1.3). */
export function breakthroughChance(target: Realm, pillQuality: QualityId): number {
  const base = target.breakthrough?.baseChance ?? 0;
  const tier = QUALITIES.find((q) => q.id === pillQuality)?.tier ?? 1;
  const r = BREAKTHROUGH_RULES;
  return Math.min(r.maxChance, base + r.pillQualityBonus * (tier - 1));
}

export interface BreakthroughOutcome {
  readonly success: boolean;
  readonly chance: number;
  readonly realmLevel: number;
  readonly cultivationExp: number;
  readonly lostExp: number;
  /** Buff mới sinh ra (Tâm ma khi thất bại). */
  readonly buffs: readonly { code: string; value: number; runs: number }[];
}

/**
 * Đột phá đại cảnh giới. Gọi khi `breakthroughTarget` khác null và đã có đan; đan mất dù
 * thành hay bại. Thành công: lên bậc mới, tu vi về 0. Thất bại: mất 20% tu vi, bị Tâm ma.
 */
export function breakthrough(
  rng: Rng,
  state: { realmLevel: number; cultivationExp: number; pillQuality: QualityId },
  realms: readonly Realm[],
): BreakthroughOutcome {
  const target = breakthroughTarget(state.realmLevel, state.cultivationExp, realms);
  if (!target) throw new RangeError("chưa tới bình cảnh, không đột phá được");
  const chance = breakthroughChance(target, state.pillQuality);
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
  const lostExp = Math.floor(state.cultivationExp * r.failExpLoss);
  return {
    success: false,
    chance,
    realmLevel: state.realmLevel,
    cultivationExp: state.cultivationExp - lostExp,
    lostExp,
    buffs: [{ code: r.heartDemon.code, value: r.heartDemon.damagePct, runs: r.heartDemon.runs }],
  };
}
