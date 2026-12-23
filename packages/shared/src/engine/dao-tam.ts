import type { RunMode } from "../contracts/runs.ts";
import type { RunResult } from "../contracts/run.ts";
import type { GameData } from "../data/index.ts";
import type { DaoChallenge, GearStat } from "../data/schema.ts";

export interface DaoRun {
  readonly characterId: string;
  readonly zoneId: string;
  readonly mode: RunMode;
  readonly result: RunResult;
}

/** Trận này có đạt mục tiêu không. Tự tạo không bao giờ tính. */
export function daoGoalMet(c: DaoChallenge, run: DaoRun): boolean {
  if (run.mode === "tu-tao" || run.characterId !== c.characterId) return false;
  const r = run.result;
  // Phá một trọng tháp không phải phá đảo giới.
  const won = r.status === "victory" && run.mode !== "leo-thap";
  const g = c.goal;
  switch (g.kind) {
    case "clear":
      return won && run.zoneId === g.zoneId;
    case "clearNoHeal":
      return won && run.zoneId === g.zoneId && (r.healsPicked ?? 0) === 0;
    case "kills":
      return r.kills >= g.count;
    case "level":
      return r.level >= g.level;
    case "endless":
      return run.mode === "vo-tan" && r.survivedSec >= g.sec;
  }
}

/** Thử thách vừa hoàn thành trong trận (chưa có trong `done`). */
export function newDaoCompletions(
  run: DaoRun,
  done: readonly string[],
  data: Pick<GameData, "daoTam">,
): DaoChallenge[] {
  return data.daoTam.filter((c) => !done.includes(c.id) && daoGoalMet(c, run));
}

/** Bonus vĩnh viễn từ các thử thách đã xong của một tu sĩ. */
export function daoStats(
  characterId: string,
  done: readonly string[],
  data: Pick<GameData, "daoTam">,
): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  for (const c of data.daoTam)
    if (c.characterId === characterId && done.includes(c.id))
      out[c.reward.stat.stat] = (out[c.reward.stat.stat] ?? 0) + c.reward.stat.value;
  return out;
}
