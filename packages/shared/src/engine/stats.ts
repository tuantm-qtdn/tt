import type { GameData } from "../data/index.ts";
import type { GearStat, RunStat } from "../data/schema.ts";

/** Chỉ số gốc đưa vào trận (POST /runs). Client không tự tính, chỉ dùng số này (mục 2.8). */
export interface PlayerRunStats {
  readonly maxHp: number;
  readonly atk: number;
  /** % sát thương cộng thêm (âm khi bị Tâm ma). */
  readonly damagePct: number;
  /** % bạo kích và % bạo thương. */
  readonly crit: number;
  readonly critDmg: number;
  /** % né đòn, tối đa 60 (mục 1.4). */
  readonly dodge: number;
  /** % sát thương gây ra hồi thành sinh lực. */
  readonly lifesteal: number;
  /** Cộng vào chỉ số trận giống tâm pháp bị động. */
  readonly mods: Partial<Record<RunStat, number>>;
  /** Thần thông có sẵn từ pháp bảo, ngoài thần thông khởi đầu của tu sĩ. */
  readonly extraSkills: readonly string[];
  /** Thiên phú Thần phẩm đang mặc. */
  readonly talents: readonly string[];
}

/** Một món đang mặc, đủ để tính chỉ số. */
export interface EquippedGear {
  readonly templateId: string;
  readonly enhanceLevel: number;
  readonly main: readonly { stat: GearStat; value: number }[];
  readonly affixes: readonly { stat: GearStat; value: number }[];
  readonly talent: string | null;
}

export interface StatsInput {
  readonly realmLevel: number;
  /** Buff đang có hiệu lực cho trận này, vd { code: "tam-ma", value: -20 }. */
  readonly buffs: readonly { code: string; value: number }[];
  /** Đồ tu sĩ được chọn đang mặc. */
  readonly gear?: readonly EquippedGear[];
}

/** Buff nào cộng vào chỉ số nào. Đan buff thêm ở T24. */
const BUFF_STAT: Readonly<Record<string, "damagePct">> = { "tam-ma": "damagePct" };

/** Chỉ số chính tăng 6% mỗi cấp cường hóa (mục 1.5). */
export const ENHANCE_MAIN_PER_LEVEL = 0.06;
/** Thủ trên đồ đổi ra giáp trong trận (trừ phẳng mỗi đòn). */
export const DEF_TO_ARMOR = 0.2;
export const MAX_DODGE = 60;

/** Chỉ số trang bị nào cộng thẳng vào chỉ số trận nào. */
const GEAR_TO_RUN: Partial<Record<GearStat, RunStat>> = {
  spd: "moveSpeed",
  luck: "luck",
  area: "area",
  cooldown: "cooldown",
  amount: "amount",
  magnet: "magnet",
  regen: "regen",
  growth: "growth",
  duration: "duration",
};

/**
 * Hàm duy nhất tính chỉ số cuối (mục 1.4): gốc theo cảnh giới, cộng phẳng từ trang bị, nhân
 * tổng % bonus, rồi buff. Công pháp (T21) cộng vào đây sau.
 */
export function computeStats(input: StatsInput, data: GameData): PlayerRunStats {
  const realm = data.realms[input.realmLevel];
  if (!realm) throw new RangeError(`không có cảnh giới ${input.realmLevel}`);
  const p = data.runRules.player;

  const sum: Partial<Record<GearStat, number>> = {};
  const add = (stat: GearStat, v: number) => (sum[stat] = (sum[stat] ?? 0) + v);
  const extraSkills: string[] = [];
  const talents: string[] = [];
  for (const g of input.gear ?? []) {
    const mult = 1 + ENHANCE_MAIN_PER_LEVEL * g.enhanceLevel;
    for (const m of g.main) add(m.stat, m.value * mult);
    for (const a of g.affixes) add(a.stat, a.value);
    const tpl = data.gearTemplates.find((t) => t.id === g.templateId);
    if (tpl?.skill && !extraSkills.includes(tpl.skill)) extraSkills.push(tpl.skill);
    if (g.talent) talents.push(g.talent);
  }
  for (const id of talents) {
    const e = data.godTalents.find((t) => t.id === id)?.effect;
    if (e?.kind === "stat") add(e.stat, e.value);
  }

  const mods: Partial<Record<RunStat, number>> = {};
  for (const [g, r] of Object.entries(GEAR_TO_RUN) as [GearStat, RunStat][]) {
    const v = sum[g];
    if (v) mods[r] = (mods[r] ?? 0) + v;
  }
  if (sum.def) mods.armor = Math.round(sum.def * DEF_TO_ARMOR * 10) / 10;

  let damagePct = sum.might ?? 0;
  for (const b of input.buffs) if (BUFF_STAT[b.code] === "damagePct") damagePct += b.value;

  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    maxHp: Math.round(
      (p.baseHp * realm.statMultiplier + (sum.hp ?? 0)) * (1 + (sum.hpPct ?? 0) / 100),
    ),
    atk: r1(p.baseAtk * realm.statMultiplier + (sum.atk ?? 0)),
    damagePct: r1(damagePct),
    crit: r1(p.baseCrit + (sum.crit ?? 0)),
    critDmg: r1(p.baseCritDmg + (sum.critDmg ?? 0)),
    dodge: r1(Math.min(MAX_DODGE, sum.dodge ?? 0)),
    lifesteal: r1(sum.lifesteal ?? 0),
    mods,
    extraSkills,
    talents,
  };
}
