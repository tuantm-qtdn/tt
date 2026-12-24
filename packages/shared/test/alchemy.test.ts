import { describe, expect, it } from "vitest";
import {
  ALCHEMY_RULES,
  BREAKTHROUGH_PILLS,
  FURNACE_RULES,
  FURNACES,
  GAME_DATA,
  RECIPES,
  Rng,
  alchemyExpFor,
  alchemyLevel,
  basePillQuality,
  computeStats,
  craft,
  craftChance,
  furnaceBonus,
  furnaceCost,
  ownedFurnaces,
  qualityUpChance,
  pillCultivation,
  pillEfficiency,
} from "../src/index.ts";

const NONE = { chance: 0, qualityUp: 0 };
const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;

describe("dữ liệu luyện đan", () => {
  it("ít nhất 15 đan phương, đủ đan đột phá", () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(15);
    for (const p of BREAKTHROUGH_PILLS) expect(RECIPES.some((r) => r.id === p.id)).toBe(true);
  });
});

describe("tỉ lệ luyện đan", () => {
  it("kẹp trong 5% đến 95%", () => {
    const r = recipe("do-kiep-dan");
    expect(craftChance(r, 1, NONE)).toBe(ALCHEMY_RULES.minChance);
    expect(craftChance(recipe("tu-khi-dan"), 30, furnaceBonus("lo-bat-quai", 5))).toBe(
      ALCHEMY_RULES.maxChance,
    );
    for (let lv = 1; lv <= 30; lv++)
      for (const f of FURNACES.map((x) => furnaceBonus(x.id, 5))) {
        const c = craftChance(r, lv, f);
        expect(c).toBeGreaterThanOrEqual(0.05);
        expect(c).toBeLessThanOrEqual(0.95);
      }
  });

  it("+5% mỗi cấp Đan thuật trên cấp đan phương, lò tốt cộng thêm", () => {
    const r = recipe("ket-dan-dan");
    expect(craftChance(r, 5, NONE)).toBeCloseTo(0.6);
    expect(craftChance(r, 7, NONE)).toBeCloseTo(0.7);
    expect(craftChance(r, 5, furnaceBonus("lo-huyen-thiet", 1))).toBeCloseTo(0.66);
  });

  it("cấp Đan thuật theo kinh nghiệm", () => {
    expect(alchemyLevel(0)).toBe(1);
    expect(alchemyLevel(alchemyExpFor(2) - 1)).toBe(1);
    expect(alchemyLevel(alchemyExpFor(2))).toBe(2);
    expect(alchemyLevel(1e12)).toBe(ALCHEMY_RULES.maxLevel);
  });
});

describe("đan lô", () => {
  it("mở dần theo thứ tự giới, lô sau mạnh hơn lô trước", () => {
    const tierOf = (id: string | null) => GAME_DATA.zones.find((z) => z.id === id)?.tier ?? 0;
    for (const [i, f] of FURNACES.entries()) {
      if (f.zoneId !== null) expect(tierOf(f.zoneId), f.id).toBeGreaterThan(0);
      const prev = FURNACES[i - 1];
      if (!prev) continue;
      expect(tierOf(f.zoneId)).toBeGreaterThan(tierOf(prev.zoneId));
      expect(f.chance).toBeGreaterThan(prev.chance);
      expect(f.qualityUp).toBeGreaterThan(prev.qualityUp);
    }
    expect(FURNACES.filter((f) => f.zoneId === null)).toHaveLength(1);
  });

  it("chỉ có lô của giới đã phá đảo, luôn đúng một lô đang dùng", () => {
    expect(ownedFurnaces([], {}, "lo-bat-quai")).toEqual([
      { id: "lo-dat-nung", level: 1, active: true },
    ]);
    const own = ownedFurnaces(["van-doc-trach"], { "lo-dong-xanh": 3 }, "lo-dong-xanh");
    expect(own).toEqual([
      { id: "lo-dat-nung", level: 1, active: false },
      { id: "lo-dong-xanh", level: 3, active: true },
    ]);
  });

  it("nâng cấp tăng cả hai chỉ số, giá tăng dần rồi dừng ở cấp tối đa", () => {
    const f = FURNACES[1]!;
    const lv1 = furnaceBonus(f.id, 1);
    const max = furnaceBonus(f.id, FURNACE_RULES.maxLevel);
    expect(max).toEqual({ chance: 0.07, qualityUp: 0.04 });
    expect(qualityUpChance(max)).toBeGreaterThan(qualityUpChance(lv1));
    expect(furnaceCost(f, 2)!.linhThach).toBeGreaterThan(furnaceCost(f, 1)!.linhThach);
    expect(furnaceCost(f, FURNACE_RULES.maxLevel)).toBeNull();
  });
});

describe("luyện", () => {
  it("phẩm đan = phẩm thảo dược thấp nhất, đôi khi lên một bậc", () => {
    expect(basePillQuality(["dia", "linh", "huyen"])).toBe("linh");
    const out = craft(Rng.fromSeed("craft"), {
      recipe: recipe("tu-khi-dan"),
      herbQualities: { "linh-chi": "huyen", "hoang-tinh": "linh" },
      furnace: NONE,
      alchemyExp: alchemyExpFor(10),
      times: 2000,
    });
    expect(out.succeeded + out.failed).toBe(2000);
    expect(out.succeeded / 2000).toBeCloseTo(0.95, 1);
    const qs = Object.fromEntries(out.pills.map((p) => [p.quality, p.qty]));
    expect(Object.keys(qs).sort()).toEqual(["huyen", "linh"]);
    expect(qs.huyen! / out.succeeded).toBeCloseTo(0.1, 1);
  });

  it("thất bại vẫn có kinh nghiệm, cùng seed ra cùng kết quả", () => {
    const input = {
      recipe: recipe("do-kiep-dan"),
      herbQualities: { "thien-tinh-thach": "pham", "cuu-chuyen-tham": "pham" } as const,
      furnace: NONE,
      alchemyExp: 0,
      times: 5,
    };
    const a = craft(Rng.fromSeed("x"), input);
    expect(a.expGained).toBe(5 * (10 + 5 * 23));
    expect(a.levelAfter).toBeGreaterThan(a.levelBefore);
    expect(craft(Rng.fromSeed("x"), input)).toEqual(a);
  });
});

describe("dùng đan", () => {
  it("đan độc trên ngưỡng làm giảm hiệu quả", () => {
    expect(pillEfficiency(0)).toBe(1);
    expect(pillEfficiency(10)).toBe(1);
    expect(pillEfficiency(14)).toBeCloseTo(0.8);
    expect(pillEfficiency(1000)).toBe(0.2);
    expect(pillCultivation(10, "pham", 1000, 0)).toBe(100);
    expect(pillCultivation(10, "linh", 1000, 0)).toBe(130);
    expect(pillCultivation(10, "pham", 1000, 14)).toBe(80);
  });

  it("buff đan vào computeStats", () => {
    const s = computeStats(
      {
        realmLevel: 0,
        buffs: [
          { code: "cuong-luc-dan", value: 13 },
          { code: "phong-hanh-dan", value: 8 },
        ],
      },
      GAME_DATA,
    );
    expect(s.damagePct).toBe(13);
    expect(s.mods.moveSpeed).toBe(8);
  });
});
