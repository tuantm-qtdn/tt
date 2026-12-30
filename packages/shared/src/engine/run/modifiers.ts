import {
  ASPECT_CLASHES,
  ASPECT_POWER,
  ELEMENT_COUNTERS,
  ELEMENT_MULTIPLIER,
} from "../../data/elements.ts";
import type {
  ActiveSkill,
  Character,
  CombatElement,
  ElementId,
  RunStat,
  SkillStats,
} from "../../data/schema.ts";
import type { Rng } from "../rng.ts";
import { skillStatsAt } from "../skill-stats.ts";
import type { SkillBoost } from "../techniques.ts";
import type { Catalog } from "./catalog.ts";
import type { RunSkillState } from "./state.ts";

export type RunModifiers = Record<RunStat, number>;

const ZERO: RunModifiers = {
  might: 0,
  maxHp: 0,
  moveSpeed: 0,
  magnet: 0,
  area: 0,
  cooldown: 0,
  amount: 0,
  regen: 0,
  armor: 0,
  growth: 0,
  luck: 0,
  duration: 0,
};

/** Cộng dồn bị động đang có và thiên phú kiểu "stat" của tu sĩ. */
export function runModifiers(
  state: RunSkillState,
  cat: Catalog,
  character?: Character,
): RunModifiers {
  const out = { ...ZERO };
  for (const p of state.passives) {
    const def = cat.passives.get(p.id);
    if (def) out[def.stat] += def.values[p.level - 1] ?? 0;
  }
  if (character?.talent.kind === "stat") out[character.talent.stat] += character.talent.value;
  if (character?.talent.kind === "tank") out.maxHp += character.talent.hpPct;
  return out;
}

/** Hồi chiêu không giảm quá mức này dù cộng bao nhiêu bị động. */
const MAX_COOLDOWN_REDUCTION = 0.6;

/**
 * Chỉ số thật của một thần thông trong trận: cấp + bị động + thiên phú tu sĩ.
 * `runLevel` là cấp trong trận, dùng cho thiên phú như của Kiếm tu; `boost` là nhánh đột phá của
 * công pháp mang thần thông này.
 */
export function effectiveSkillStats(
  skill: ActiveSkill,
  level: number,
  mods: RunModifiers,
  character?: Character,
  runLevel = 1,
  boost?: SkillBoost,
): SkillStats {
  const s = skillStatsAt(skill, level);
  let amount = s.amount + mods.amount + (boost?.amount ?? 0);
  const t = character?.talent;
  if (t?.kind === "amountPerLevels" && character?.startSkill === skill.id) {
    amount += Math.floor(runLevel / t.every) * t.amount;
  }
  const pet =
    t?.kind === "summonPerLevel" && skill.kind === "summon" ? (t.pct * runLevel) / 100 : 0;
  return {
    damage: s.damage * (1 + mods.might / 100) * (1 + pet) * (1 + (boost?.damagePct ?? 0) / 100),
    cooldown: s.cooldown * (1 - Math.min(MAX_COOLDOWN_REDUCTION, mods.cooldown / 100)),
    amount: Math.min(amount, skill.maxAmount ?? Infinity),
    area: s.area * (1 + mods.area / 100) * (1 + (boost?.areaPct ?? 0) / 100),
    speed: s.speed,
    duration: s.duration * (1 + mods.duration / 100),
    pierce: s.pierce,
  };
}

/** `mine` khắc `theirs`, khắc lẫn nhau, bị khắc, hay không liên quan. */
export type Matchup = "counters" | "clash" | "neutral" | "countered";

export function elementMatchup(mine: CombatElement, theirs: CombatElement): Matchup {
  if (ASPECT_CLASHES[mine] === theirs) return "clash";
  const counters: Partial<Record<CombatElement, ElementId>> = ELEMENT_COUNTERS;
  if (counters[mine] === theirs) return "counters";
  if (counters[theirs] === mine) return "countered";
  return "neutral";
}

export function elementMultiplier(attacker: CombatElement, defender: CombatElement): number {
  const m = elementMatchup(attacker, defender);
  if (m !== "neutral") return ELEMENT_MULTIPLIER[m];
  const power: Partial<Record<CombatElement, number>> = ASPECT_POWER;
  return power[attacker] ?? 1;
}

export interface HitInput {
  readonly atk: number;
  /** Hệ số đã gồm bonus sát thương (từ effectiveSkillStats). */
  readonly coefficient: number;
  readonly monsterDef: number;
  readonly skillElement: CombatElement;
  readonly monsterElement: CombatElement;
  /** % */
  readonly crit: number;
  /** % */
  readonly critDmg: number;
  /** Nhân thêm, vd −20% khi bị Tâm ma. */
  readonly extra?: number;
}

/** Sát thương một đòn trúng (mục 1.9). Rút đúng một số ngẫu nhiên cho bạo kích. */
export function hitDamage(rng: Rng, h: HitInput): { damage: number; crit: boolean } {
  const crit = rng.chance(h.crit / 100);
  const damage =
    h.atk *
    h.coefficient *
    (100 / (100 + h.monsterDef)) *
    elementMultiplier(h.skillElement, h.monsterElement) *
    (crit ? h.critDmg / 100 : 1) *
    (h.extra ?? 1);
  return { damage, crit };
}
