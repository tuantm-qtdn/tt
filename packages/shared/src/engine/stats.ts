import type { GameData } from "../data/index.ts";

/** Chỉ số gốc đưa vào trận (POST /runs). Client không tự tính, chỉ dùng số này (mục 2.8). */
export interface PlayerRunStats {
  readonly maxHp: number;
  readonly atk: number;
  /** % sát thương cộng thêm (âm khi bị Tâm ma). */
  readonly damagePct: number;
}

export interface StatsInput {
  readonly realmLevel: number;
  /** Buff đang có hiệu lực cho trận này, vd { code: "tam-ma", value: -20 }. */
  readonly buffs: readonly { code: string; value: number }[];
}

/** Buff nào cộng vào chỉ số nào. Đan buff thêm ở T24. */
const BUFF_STAT: Readonly<Record<string, "damagePct">> = { "tam-ma": "damagePct" };

/**
 * Hàm duy nhất tính chỉ số cuối (mục 1.4). Bản đầu: chỉ số gốc theo cảnh giới và buff.
 * Trang bị (T16) và công pháp (T21) cộng vào đây sau.
 */
export function computeStats(input: StatsInput, data: GameData): PlayerRunStats {
  const realm = data.realms[input.realmLevel];
  if (!realm) throw new RangeError(`không có cảnh giới ${input.realmLevel}`);
  const p = data.runRules.player;
  let damagePct = 0;
  for (const b of input.buffs) if (BUFF_STAT[b.code] === "damagePct") damagePct += b.value;
  return {
    maxHp: Math.round(p.baseHp * realm.statMultiplier),
    atk: Math.round(p.baseAtk * realm.statMultiplier * 10) / 10,
    damagePct,
  };
}
