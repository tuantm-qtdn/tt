import { bossScale } from "./boss-traits.ts";
import { zoneDamageScale } from "./ladder.ts";
import type { Boss, BossAttack } from "./schema.ts";
import { BOSS_PACK } from "./zone-pack.ts";

/** Sát thương ở giới đầu, theo thang chung. */
const first = (v: number) => Math.round(v * zoneDamageScale(1));

const BASE: readonly Boss[] = [
  {
    id: "thanh-van-lao-thu",
    special: { move: "re-dam", ultimate: "mam-cay", damage: first(28) },
    phases: [
      {
        hpBelow: 1,
        cooldown: 3.5,
        speedScale: 1,
        attacks: [
          { kind: "slam", radius: 64, delay: 1.2, damage: first(28), count: 1, spread: 0 },
          { kind: "summon", monster: "moc-yeu", count: 8 },
        ],
      },
      {
        hpBelow: 0.66,
        cooldown: 3,
        speedScale: 1.15,
        attacks: [
          { kind: "slam", radius: 64, delay: 1.1, damage: first(30), count: 1, spread: 0 },
          { kind: "nova", radius: 144, delay: 1.5, damage: first(26) },
          { kind: "summon", monster: "dang-xa", count: 6 },
        ],
      },
      {
        hpBelow: 0.33,
        cooldown: 2.4,
        speedScale: 1.3,
        attacks: [
          { kind: "slam", radius: 56, delay: 1, damage: first(32), count: 4, spread: 96 },
          { kind: "nova", radius: 160, delay: 1.3, damage: first(30) },
          { kind: "summon", monster: "thanh-lang", count: 6 },
        ],
      },
    ],
  },
  ...BOSS_PACK,
];

function boostedAttack(a: BossAttack, k: ReturnType<typeof bossScale>): BossAttack {
  if (a.kind === "summon") return { ...a, count: Math.round(a.count * k.summon) };
  return {
    ...a,
    radius: Math.round(a.radius * k.radius),
    damage: Math.round(a.damage * k.damage),
  };
}

/** Boss 3 pha (mục 1.9), đã nhân đặc tính riêng. Pha đổi theo máu còn lại; đòn lớn có vùng báo trước. */
export const BOSSES: readonly Boss[] = BASE.map((b) => {
  const k = bossScale(b.id);
  return {
    ...b,
    special: { ...b.special, damage: Math.round(b.special.damage * k.damage * k.special) },
    phases: b.phases.map((p) => ({
      ...p,
      cooldown: Math.round(p.cooldown * k.cooldown * 100) / 100,
      attacks: p.attacks.map((a) => boostedAttack(a, k)),
    })),
  };
});
