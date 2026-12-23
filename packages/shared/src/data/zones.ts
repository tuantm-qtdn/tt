import type { Zone } from "./schema.ts";
import { ZONE_PACK } from "./zone-pack.ts";

/** 9 giới (mục 1.8). Thanh Vân Sơn là giới tập chơi; giới 2 đến 9 ở zone-pack.ts. */
export const ZONES: readonly Zone[] = [
  {
    id: "thanh-van-son",
    name: "Thanh Vân Sơn",
    element: "moc",
    tier: 1,
    unlockRealm: 0,
    durationSec: 900,
    waves: [
      { fromSec: 0, toSec: 60, perSec: 1, hpScale: 1, monsters: [{ id: "moc-yeu", weight: 1 }] },
      {
        fromSec: 60,
        toSec: 180,
        perSec: 2,
        hpScale: 1,
        monsters: [
          { id: "moc-yeu", weight: 3 },
          { id: "doc-nhen", weight: 2 },
        ],
      },
      {
        fromSec: 180,
        toSec: 300,
        perSec: 3,
        hpScale: 1.2,
        monsters: [
          { id: "moc-yeu", weight: 2 },
          { id: "doc-nhen", weight: 2 },
          { id: "dang-xa", weight: 2 },
        ],
      },
      {
        fromSec: 300,
        toSec: 480,
        perSec: 4,
        hpScale: 1.5,
        monsters: [
          { id: "doc-nhen", weight: 2 },
          { id: "dang-xa", weight: 3 },
          { id: "thanh-lang", weight: 1 },
        ],
      },
      {
        fromSec: 480,
        toSec: 660,
        perSec: 5,
        hpScale: 2,
        monsters: [
          { id: "dang-xa", weight: 2 },
          { id: "thanh-lang", weight: 3 },
          { id: "son-tinh", weight: 1 },
        ],
      },
      {
        fromSec: 660,
        toSec: 840,
        perSec: 6,
        hpScale: 2.8,
        monsters: [
          { id: "thanh-lang", weight: 3 },
          { id: "son-tinh", weight: 2 },
          { id: "doc-nhen", weight: 2 },
        ],
      },
      {
        fromSec: 840,
        toSec: 900,
        perSec: 8,
        hpScale: 3.5,
        monsters: [
          { id: "thanh-lang", weight: 2 },
          { id: "son-tinh", weight: 2 },
        ],
      },
    ],
    elites: [
      { atSec: 300, id: "lang-vuong", count: 1, traits: ["fast"] },
      { atSec: 600, id: "thu-linh", count: 1, traits: ["shield", "explode"] },
      { atSec: 600, id: "lang-vuong", count: 2, traits: ["split"] },
    ],
    boss: { atSec: 900, id: "thanh-van-lao-thu" },
  },
  ...ZONE_PACK,
];
