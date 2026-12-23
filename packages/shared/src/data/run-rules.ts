import type { RunRules } from "./schema.ts";

/** Luật chung của một trận survivors (mục 1.8, 1.9, 2.8). */
export const RUN_RULES: RunRules = {
  fixedStep: 1 / 60,
  maxActiveSkills: 6,
  maxPassiveSkills: 6,
  maxSkillLevel: 8,
  levelUpChoices: 3,
  extraChoiceLuck: 50,
  baseRerolls: 2,
  baseBanishes: 1,
  maxAliveMonsters: 400,
  maxDamageNumbers: 60,
  bossFightMaxSec: 600,
  maxBonusChests: 10,
  xpCurve: { first: 5, step: 8 },
  player: {
    baseHp: 100,
    baseAtk: 10,
    baseCrit: 5,
    baseCritDmg: 150,
    moveSpeed: 60,
    magnet: 24,
    radius: 6,
    invulnSec: 0.5,
  },
};
