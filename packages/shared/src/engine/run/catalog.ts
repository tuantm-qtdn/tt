import type { GameData } from "../../data/index.ts";
import type { ActiveSkill, PassiveSkill } from "../../data/schema.ts";

/** Tra cứu nhanh theo id. Tạo một lần cho mỗi trận rồi truyền đi, không tạo lại mỗi frame. */
export interface Catalog {
  readonly data: GameData;
  readonly actives: ReadonlyMap<string, ActiveSkill>;
  readonly passives: ReadonlyMap<string, PassiveSkill>;
  /** Thần thông gốc → thần thông dung hợp từ nó. */
  readonly evolvesInto: ReadonlyMap<string, string>;
  /** Ngược lại: thần thông dung hợp → thần thông gốc. */
  readonly evolvesFrom: ReadonlyMap<string, string>;
}

export function makeCatalog(data: GameData): Catalog {
  return {
    data,
    actives: new Map(data.activeSkills.map((s) => [s.id, s])),
    passives: new Map(data.passiveSkills.map((s) => [s.id, s])),
    evolvesInto: new Map(data.fusions.map((f) => [f.skill, f.result])),
    evolvesFrom: new Map(data.fusions.map((f) => [f.result, f.skill])),
  };
}

export function maxLevelOf(skill: ActiveSkill | PassiveSkill): number {
  return "upgrades" in skill ? skill.upgrades.length + 1 : skill.values.length;
}
