import { describe, expect, it } from "vitest";
import {
  CHESTS,
  chestHerbs,
  chestOdds,
  chestPrice,
  chestZone,
  GAME_DATA,
  openChests,
  Rng,
  type Zone,
} from "../src/index.ts";

const zones = GAME_DATA.zones;
const first = zones[0] as Zone;
const chest = (id: string) => {
  const c = CHESTS.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
};

describe("rương Bảo Các", () => {
  it("theo giới cao nhất đã phá đảo ở Lịch luyện, chưa phá đảo thì giới đầu", () => {
    const top = zones.reduce((a, b) => (b.tier > a.tier ? b : a));
    expect(chestZone([], zones)).toBe(first);
    expect(
      chestZone(
        [
          { zoneId: top.id, mode: "thuong", cleared: false },
          { zoneId: top.id, mode: "vo-tan", cleared: true },
        ],
        zones,
      ),
    ).toBe(first);
    expect(chestZone([{ zoneId: top.id, mode: "thuong", cleared: true }], zones)).toBe(top);
  });

  it("tỉ lệ hiện cho người chơi cộng đủ 100% và khớp kết quả mở thật", () => {
    for (const z of zones) expect(chestOdds(z).reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1);
    const n = 20000;
    const { items } = openChests(Rng.fromSeed("ti-le"), chest("trang-bi"), first, n);
    for (const o of chestOdds(first)) {
      const got = items.filter((i) => i.quality === o.quality).length / n;
      expect(Math.abs(got - o.chance)).toBeLessThan(0.015);
    }
  });

  it("mỗi rương ra đúng loại và đủ số", () => {
    const count = (id: string) => {
      const c = chest(id);
      const r = openChests(Rng.fromSeed(id), c, first, 10);
      return {
        items: r.items.length,
        stacks: r.stacks,
        qty: r.stacks.reduce((s, x) => s + x.qty, 0),
      };
    };
    expect(count("trang-bi")).toMatchObject({ items: 10, qty: 0 });
    const herbs = count("duoc");
    expect(herbs).toMatchObject({ items: 0, qty: 30 });
    const allowed = new Set(chestHerbs(first).map((h) => h.id));
    expect(herbs.stacks.every((s) => allowed.has(s.code))).toBe(true);
    expect(count("linh-thu")).toMatchObject({ items: 0, qty: 10 });
    const scrolls = count("bi-tich");
    expect(scrolls).toMatchObject({ items: 0, qty: 10 });
    expect(scrolls.stacks.every((s) => s.code.startsWith("bi-tich-"))).toBe(true);
  });

  it("giá nhân theo cấp giới và số rương", () => {
    const c = chest("duoc");
    expect(chestPrice(c, { ...first, tier: 3 }, 10)).toBe(c.pricePerTier * 30);
  });
});
