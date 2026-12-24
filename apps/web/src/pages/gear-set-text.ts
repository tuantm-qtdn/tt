import { GAME_DATA, type GearSet, SET_FOUR, SET_TWO, type SetBoostStat } from "@tt/shared";
import { procText } from "./proc-text.ts";

const BOOST: Readonly<Record<SetBoostStat, string>> = {
  hp: "Sinh lực",
  atk: "Công",
  armor: "Giáp",
  critDmg: "Bạo thương",
};

/** Hai mốc của một bộ: cần mấy món, được gì. */
export const setSteps = (s: GearSet): readonly { need: number; text: string }[] => [
  {
    need: SET_TWO,
    text: (Object.entries(s.two) as [SetBoostStat, number][])
      .map(([k, v]) => `${BOOST[k]} +${v}%`)
      .join(", "),
  },
  { need: SET_FOUR, text: procText(s.four) },
];

/** Các giới rơi bộ này, theo thứ tự bậc. */
export const setZones = (s: GearSet): string =>
  GAME_DATA.zones
    .filter((z) => s.zones.includes(z.id))
    .sort((a, b) => a.tier - b.tier)
    .map((z) => `${z.name} (bậc ${z.tier})`)
    .join(", ");
