import { describe, expect, it } from "vitest";
import {
  CHESTS,
  chestEntries,
  chestHerbs,
  chestOdds,
  chestPrice,
  chestZone,
  GAME_DATA,
  hatchPet,
  openChests,
  PET_EGG,
  Rng,
  scrollTechnique,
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

  it("bảng tỉ lệ của mọi rương ở mọi giới cộng đủ 100%", () => {
    for (const z of zones)
      for (const c of CHESTS) {
        expect(chestOdds(c, z).reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1);
        expect(chestEntries(c, z).reduce((s, o) => s + o.chance, 0)).toBeCloseTo(1);
      }
  });

  // Mở hàng chục nghìn rương: máy CI chậm mất hơn 4 giây, sát mức mặc định 5 giây.
  it("bảng tỉ lệ khớp kết quả mở thật ở mọi giới", () => {
    const n = 1500;
    for (const z of zones)
      for (const c of CHESTS) {
        const { items, stacks } = openChests(Rng.fromSeed(`${z.id}-${c.id}`), c, z, n);
        const seen = new Map<string, number>();
        const add = (key: string, qty: number) => seen.set(key, (seen.get(key) ?? 0) + qty);
        for (const i of items) {
          add(i.quality, 1);
          add(i.templateId, 1);
        }
        for (const s of stacks) {
          add(s.quality, s.qty);
          add(scrollTechnique(s.code) ?? s.code, s.qty);
        }
        const rolls = n * c.rolls;
        // Rương linh thú chỉ ra trứng; tỉ lệ nở là của hatchPet, thử riêng ở dưới.
        const kinds = c.id === "linh-thu" ? [{ id: PET_EGG, chance: 1 }] : chestEntries(c, z);
        const table = [
          ...chestOdds(c, z).map((o) => ({ id: o.quality as string, chance: o.chance })),
          ...kinds,
        ];
        const sum = [...seen.values()].reduce((s, x) => s + x, 0);
        expect(sum).toBe(rolls * 2);
        for (const t of table) {
          const got = (seen.get(t.id) ?? 0) / rolls;
          // 5 độ lệch chuẩn, cộng một lượt cho món rất hiếm.
          const slack = 5 * Math.sqrt((t.chance * (1 - t.chance)) / rolls) + 1 / rolls;
          expect(Math.abs(got - t.chance), `${z.id} ${c.id} ${t.id}`).toBeLessThanOrEqual(slack);
          seen.delete(t.id);
        }
        expect([...seen.keys()], `${z.id} ${c.id}: ra thứ không có trong bảng`).toEqual([]);
      }
  }, 20_000);

  it("rương trang bị ra cấp ngẫu nhiên như đồ rơi ở Lịch luyện của giới đó", () => {
    for (const [tier, min, max] of [
      [1, 1, 5],
      [2, 1, 10],
      [3, 6, 15],
    ] as const) {
      const zone = zones.find((z) => z.tier === tier) as Zone;
      const { items } = openChests(Rng.fromSeed(`cap-${tier}`), chest("trang-bi"), zone, 500);
      const seen = [...new Set(items.map((i) => i.itemLevel))].sort((a, b) => a - b);
      expect(seen).toEqual(Array.from({ length: max - min + 1 }, (_, i) => min + i));
    }
  });

  it("tỉ lệ nở từng linh thú khớp lúc ấp trứng", () => {
    const n = 20000;
    const rng = Rng.fromSeed("trung");
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const { id } = hatchPet(rng);
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    for (const e of chestEntries(chest("linh-thu"), first))
      expect(Math.abs((seen.get(e.id) ?? 0) / n - e.chance)).toBeLessThan(0.015);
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
