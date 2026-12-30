import { REALMS } from "../data/realms.ts";
import { ZONES } from "../data/zones.ts";
import { EMPTY_WARDROBE } from "../contracts/wardrobe.ts";
import type { GameState } from "../contracts/player.ts";
import { ACTIVE_SKILLS } from "../data/skills.ts";
import { combatElement } from "../data/elements.ts";
import type {
  ActiveSkill,
  Character,
  CharacterNeed,
  CombatElement,
  ElementId,
} from "../data/schema.ts";

type Player = NonNullable<GameState["player"]>;
export type CharacterRow = Player["characters"][number];

/** Tiến trình riêng của một tu sĩ; chưa có dòng thì coi như mới nhập đạo. */
export const characterRow = (player: Pick<Player, "characters">, id: string): CharacterRow =>
  player.characters.find((c) => c.id === id) ?? {
    id,
    unlocked: false,
    realmLevel: 0,
    cultivationExp: 0,
    daoSeeds: [],
    techniques: [],
    masteryExp: 0,
    spiritRoot: null,
    meridians: [],
    daoTam: [],
    wardrobe: EMPTY_WARDROBE,
  };

/** Cảnh giới cao nhất trong các tu sĩ đã mở, dùng cho thứ chung như học công pháp, mở tu sĩ mới. */
export const highestRealm = (player: Pick<Player, "characters">): number =>
  Math.max(0, ...player.characters.filter((c) => c.unlocked).map((c) => c.realmLevel));

/** Hệ của tu sĩ là hệ của thần thông khởi đầu. */
export function characterElement(
  c: Pick<Character, "id" | "startSkill">,
  skills: readonly ActiveSkill[] = ACTIVE_SKILLS,
): ElementId {
  const skill = skills.find((s) => s.id === c.startSkill);
  if (!skill) throw new RangeError(`tu sĩ "${c.id}" không có thần thông khởi đầu`);
  return skill.element;
}

/** Hệ của tu sĩ khi xét khắc chế: Phật tu là Quang, Ma tu là Ám, còn lại là ngũ hành. */
export function characterCombatElement(
  c: Pick<Character, "id" | "startSkill">,
  skills: readonly ActiveSkill[] = ACTIVE_SKILLS,
): CombatElement {
  const skill = skills.find((s) => s.id === c.startSkill);
  return skill ? combatElement(skill) : characterElement(c, skills);
}

/** Những gì cần để xét điều kiện mở khóa tu sĩ. */
export interface UnlockContext {
  /** Cảnh giới cao nhất trong các tu sĩ đã mở. */
  readonly realmLevel: number;
  /** Tổng tinh anh đã diệt, lò đan đã luyện, trận thắng (mục 1.8b). */
  readonly elitesKilled?: number;
  readonly crafts?: number;
  readonly wins?: number;
  readonly clearedZones?: readonly string[];
  readonly towerFloor?: number;
}

interface NeedState {
  readonly met: boolean;
  readonly text: string;
}

/** Từng điều kiện mở khóa của tu sĩ, đã đạt hay chưa. */
export const characterNeeds = (c: Character, ctx: UnlockContext): readonly NeedState[] =>
  [c.unlock, ...(c.unlockAlso ?? [])].map((u) => needState(u, ctx));

/** Đủ mọi điều kiện mở khóa chưa, và dòng mô tả điều kiện cho giao diện. */
export function characterUnlock(c: Character, ctx: UnlockContext): NeedState {
  const needs = characterNeeds(c, ctx);
  return { met: needs.every((n) => n.met), text: needs.map((n) => n.text).join("; ") };
}

function needState(u: CharacterNeed, ctx: UnlockContext): NeedState {
  switch (u.kind) {
    case "default":
      return { met: true, text: "Có sẵn" };
    case "realm":
      return {
        met: ctx.realmLevel >= u.level,
        text: `Đạt ${REALMS[u.level]?.name ?? `cảnh giới ${u.level}`}`,
      };
    case "elites": {
      const n = ctx.elitesKilled ?? 0;
      return {
        met: n >= u.count,
        text: `Diệt ${u.count} tinh anh (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "crafts": {
      const n = ctx.crafts ?? 0;
      return {
        met: n >= u.count,
        text: `Luyện ${u.count} lò đan (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "wins": {
      const n = ctx.wins ?? 0;
      return {
        met: n >= u.count,
        text: `Thắng ${u.count} trận (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "tower": {
      const n = ctx.towerFloor ?? 0;
      return {
        met: n >= u.floor,
        text: `Vượt tầng ${u.floor} Thông Thiên Tháp (${Math.min(n, u.floor)}/${u.floor})`,
      };
    }
    case "zoneCleared":
      return {
        met: (ctx.clearedZones ?? []).includes(u.zoneId),
        text: `Phá đảo ${ZONES.find((z) => z.id === u.zoneId)?.name ?? u.zoneId}`,
      };
  }
}
