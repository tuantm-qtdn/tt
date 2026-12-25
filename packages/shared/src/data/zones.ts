import type { Zone } from "./schema.ts";
import { WAVE_CURVE } from "./wave-curve.ts";
import { ZONE_PACK } from "./zone-pack.ts";

/** Yêu thú Thanh Vân Sơn theo từng đợt của WAVE_CURVE, kèm trọng số. */
const MONSTERS_BY_WAVE: readonly (readonly [string, number])[][] = [
  [["moc-yeu", 1]],
  [
    ["moc-yeu", 3],
    ["doc-nhen", 2],
  ],
  [
    ["moc-yeu", 2],
    ["doc-nhen", 2],
    ["dang-xa", 2],
  ],
  [
    ["doc-nhen", 2],
    ["dang-xa", 3],
    ["thanh-lang", 1],
  ],
  [
    ["dang-xa", 2],
    ["thanh-lang", 3],
    ["son-tinh", 1],
  ],
  [
    ["thanh-lang", 3],
    ["son-tinh", 2],
    ["doc-nhen", 2],
  ],
  [
    ["thanh-lang", 2],
    ["son-tinh", 2],
  ],
];

/**
 * 9 giới chính (mục 1.8) rồi tới các giới nhánh. Thanh Vân Sơn là giới tập chơi; các giới khác ở
 * zone-pack.ts.
 */
export const ZONES: readonly Zone[] = [
  {
    id: "thanh-van-son",
    name: "Thanh Vân Sơn",
    element: "moc",
    tier: 1,
    unlockRealm: 0,
    durationSec: 900,
    waves: WAVE_CURVE.map((w, i) => ({
      fromSec: w.from,
      toSec: w.to,
      perSec: w.perSec,
      hpScale: w.hp,
      dmgScale: w.dmg,
      monsters: (MONSTERS_BY_WAVE[i] ?? []).map(([id, weight]) => ({ id, weight })),
    })),
    elites: [
      { atSec: 300, id: "lang-vuong", count: 1, traits: ["fast"] },
      { atSec: 450, id: "lang-vuong", count: 1, traits: ["split"] },
      { atSec: 600, id: "thu-linh", count: 1, traits: ["shield", "explode"] },
      { atSec: 600, id: "lang-vuong", count: 2, traits: ["split"] },
      { atSec: 750, id: "thu-linh", count: 1, traits: ["explode"] },
    ],
    boss: { atSec: 900, id: "thanh-van-lao-thu" },
  },
  ...ZONE_PACK,
];

/** 9 giới chính, mỗi giới ứng với một đại cảnh giới và một trọng tháp. */
export const MAIN_ZONES: readonly Zone[] = ZONES.filter((z) => !z.branch);

/** Thang khó 18 giới: xếp theo cấp giới, cảnh giới mở tăng dần, giới sau luôn khó hơn giới trước. */
export const ZONE_LADDER: readonly Zone[] = [...ZONES].sort((a, b) => a.tier - b.tier);
