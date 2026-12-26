import { boosted, bossScale, ELITE_SCALE } from "./boss-traits.ts";
import { zoneDamageScale, zoneHpScale } from "./ladder.ts";
import type { Monster } from "./schema.ts";
import { ZONE_PACK_MONSTERS } from "./zone-pack.ts";

/** Yêu thú giới Thanh Vân Sơn (giới tập chơi, hệ Mộc). Tốc độ và bán kính tính bằng pixel trận. */
const BASE: readonly Monster[] = [
  {
    id: "moc-yeu",
    name: "Mộc yêu",
    tier: "normal",
    element: "moc",
    hp: 8,
    damage: 4,
    def: 0,
    speed: 56,
    radius: 10,
    xp: 1,
  },
  {
    id: "doc-nhen",
    name: "Độc nhện",
    tier: "normal",
    element: "moc",
    hp: 6,
    damage: 3,
    def: 0,
    speed: 88,
    radius: 8,
    xp: 1,
  },
  {
    id: "dang-xa",
    name: "Đằng xà",
    tier: "normal",
    element: "moc",
    hp: 22,
    damage: 6,
    def: 2,
    speed: 72,
    radius: 10,
    xp: 2,
  },
  {
    id: "thanh-lang",
    name: "Thanh lang",
    tier: "normal",
    element: "kim",
    hp: 30,
    damage: 8,
    def: 2,
    speed: 104,
    radius: 12,
    xp: 3,
  },
  {
    id: "son-tinh",
    name: "Sơn tinh",
    tier: "normal",
    element: "tho",
    hp: 70,
    damage: 10,
    def: 8,
    speed: 40,
    radius: 16,
    xp: 5,
  },
  {
    id: "lang-vuong",
    name: "Thanh Lang Vương",
    tier: "elite",
    element: "kim",
    hp: 900,
    damage: 14,
    def: 6,
    speed: 84,
    radius: 20,
    xp: 40,
  },
  {
    id: "thu-linh",
    name: "Thụ linh ngàn năm",
    tier: "elite",
    element: "moc",
    hp: 4000,
    damage: 18,
    def: 10,
    speed: 44,
    radius: 24,
    xp: 60,
  },
  {
    id: "thanh-van-lao-thu",
    name: "Thanh Vân Lão Thụ",
    tier: "boss",
    element: "moc",
    hp: 45000,
    damage: 24,
    def: 12,
    speed: 52,
    radius: 36,
    xp: 0,
  },
];

/** Giới đầu cũng đi theo thang như mọi giới khác. */
const FIRST: readonly Monster[] = BASE.map((m) => ({
  ...m,
  hp: Math.round(m.hp * zoneHpScale(1)),
  damage: Math.round(m.damage * zoneDamageScale(1)),
}));

export const MONSTERS: readonly Monster[] = [...FIRST, ...ZONE_PACK_MONSTERS].map((m) =>
  m.tier === "boss"
    ? boosted(m, bossScale(m.id))
    : m.tier === "elite"
      ? boosted(m, ELITE_SCALE)
      : m,
);
