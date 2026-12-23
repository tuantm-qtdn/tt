import type { Boss } from "./schema.ts";

/** Boss 3 pha (mục 1.9). Pha đổi theo máu còn lại; đòn lớn có vùng báo trước. */
export const BOSSES: readonly Boss[] = [
  {
    id: "thanh-van-lao-thu",
    phases: [
      {
        hpBelow: 1,
        cooldown: 3.5,
        speedScale: 1,
        attacks: [
          { kind: "slam", radius: 32, delay: 1.2, damage: 28, count: 1, spread: 0 },
          { kind: "summon", monster: "moc-yeu", count: 8 },
        ],
      },
      {
        hpBelow: 0.66,
        cooldown: 3,
        speedScale: 1.15,
        attacks: [
          { kind: "slam", radius: 32, delay: 1.1, damage: 30, count: 1, spread: 0 },
          { kind: "nova", radius: 72, delay: 1.5, damage: 26 },
          { kind: "summon", monster: "dang-xa", count: 6 },
        ],
      },
      {
        hpBelow: 0.33,
        cooldown: 2.4,
        speedScale: 1.3,
        attacks: [
          { kind: "slam", radius: 28, delay: 1, damage: 32, count: 4, spread: 48 },
          { kind: "nova", radius: 80, delay: 1.3, damage: 30 },
          { kind: "summon", monster: "thanh-lang", count: 6 },
        ],
      },
    ],
  },
];
