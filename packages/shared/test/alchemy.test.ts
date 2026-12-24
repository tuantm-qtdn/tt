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
  bestHerbs,
  bossRecipe,
  chestRecipes,
  computeStats,
  knownRecipes,
  RECIPE_FIND,
  craft,
  craftChance,
  furnaceBonus,
  furnaceCost,
  ownedFurnaces,
  qualityUpChance,
  canPattern,
  fusedQuality,
  pillBuffValue,
  pillCode,
  pillCultivation,
  pillEfficiency,
  pillOf,
  QUALITIES,
  stackName,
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

describe("đan văn", () => {
  const brew = (id: string, times: number) =>
    craft(Rng.fromSeed("van"), {
      recipe: recipe(id),
      herbQualities: Object.fromEntries(recipe(id).herbs.map((h) => [h.herb, "pham" as const])),
      furnace: NONE,
      alchemyExp: 1e9,
      times,
    });
  const count = (id: string, times: number) =>
    brew(id, times).pills.reduce((n, p) => n + (p.pattern ? p.qty : 0), 0);

  it("ra gần đúng tỉ lệ, chỉ ở tu vi đan và buff đan", () => {
    const out = brew("tu-khi-dan", 5000);
    expect(count("tu-khi-dan", 5000) / out.succeeded).toBeCloseTo(ALCHEMY_RULES.pattern.chance, 1);
    expect(count("tu-khi-dan", 5000)).toBeGreaterThan(0);
    expect(count("cuong-luc-dan", 5000)).toBeGreaterThan(0);
    expect(count("truc-co-dan", 5000)).toBe(0);
    expect(out.pills.reduce((n, p) => n + p.qty, 0)).toBe(out.succeeded);
  });

  it("mã kho đọc ngược lại được, đan không có vân thì không nhận mã đan văn", () => {
    for (const r of RECIPES) {
      expect(pillOf(r.id)).toMatchObject({ recipe: { id: r.id }, pattern: false, power: 1 });
      const p = pillOf(pillCode(r.id, true));
      if (canPattern(r)) expect(p).toMatchObject({ recipe: { id: r.id }, pattern: true });
      else expect(p).toBeNull();
    }
    expect(pillOf("linh-chi")).toBeNull();
    expect(stackName(pillCode("tu-khi-dan", true))).toBe("Tụ Khí Đan (đan văn)");
  });

  it("nhân tác dụng của tu vi đan và buff đan", () => {
    const { power } = ALCHEMY_RULES.pattern;
    expect(pillCultivation({ pct: 10, max: 1000 }, "pham", 1000, 0, power)).toBe(150);
    expect(pillBuffValue(8, "pham", power)).toBe(12);
  });
});

describe("chọn sẵn phẩm thảo dược", () => {
  const pick = (stock: Record<string, number>) =>
    bestHerbs(recipe("tu-khi-dan"), (herb, q) => stock[`${herb}|${q}`] ?? 0);

  it("bỏ qua phẩm cao mà không đủ số, và không phí cây phẩm cao hơn mức đan ra", () => {
    // Tụ Khí Đan cần 2 Linh Chi, 1 Hoàng Tinh.
    const stock = { "linh-chi|pham": 3, "linh-chi|dia": 1, "hoang-tinh|linh": 4 };
    expect(pick(stock)).toEqual({ "linh-chi": "pham", "hoang-tinh": "linh" });
    expect(pick({ ...stock, "hoang-tinh|pham": 1 })).toEqual({
      "linh-chi": "pham",
      "hoang-tinh": "pham",
    });
    expect(pick({ ...stock, "linh-chi|huyen": 2 })).toEqual({
      "linh-chi": "huyen",
      "hoang-tinh": "linh",
    });
  });

  it("thiếu một loại thì không chọn được", () => {
    expect(pick({ "linh-chi|dia": 1, "hoang-tinh|linh": 4 })).toBeNull();
  });
});

describe("ghép thảo dược", () => {
  it("lên đúng một phẩm, Thần phẩm thì hết", () => {
    expect(fusedQuality("pham")).toBe("linh");
    expect(fusedQuality("tien")).toBe("than");
    expect(fusedQuality("than")).toBeNull();
  });

  it("ghép luôn lỗ tổng tác dụng, nên không phải cách tăng tu vi nhanh", () => {
    for (const [i, x] of QUALITIES.entries()) {
      const next = QUALITIES[i + 1];
      if (next)
        expect(next.statMultiplier).toBeLessThan(x.statMultiplier * ALCHEMY_RULES.fuseCount);
    }
  });
});

describe("đan lô có hệ", () => {
  it("cùng hệ với một thảo dược thì được cộng, khác hệ thì không", () => {
    // Tụ Khí Đan: Linh Chi hệ mộc, Hoàng Tinh hệ thổ.
    const r = recipe("tu-khi-dan");
    expect(furnaceBonus("lo-dong-xanh", 1, r)).toEqual({ chance: 0.09, qualityUp: 0.06 });
    expect(furnaceBonus("lo-dia-hoa", 1, r)).toEqual(furnaceBonus("lo-dia-hoa", 1));
    expect(furnaceBonus("lo-bat-quai", 1, r)).toEqual(furnaceBonus("lo-bat-quai", 1));
  });

  it("lô cùng hệ đã nâng hết vượt lô kế tiếp chưa nâng; đủ năm hệ", () => {
    for (const [i, f] of FURNACES.entries()) {
      const next = FURNACES[i + 1];
      const r = RECIPES.find((x) => furnaceBonus(f.id, 1, x).chance > f.chance);
      if (!next || !r) continue;
      expect(furnaceBonus(f.id, FURNACE_RULES.maxLevel, r).chance).toBeGreaterThan(next.chance);
    }
    expect(new Set(FURNACES.flatMap((f) => f.element ?? [])).size).toBe(5);
  });
});

describe("tìm đan phương", () => {
  it("đan độ kiếp và xóa Tâm ma luôn biết sẵn", () => {
    const known = knownRecipes([]);
    for (const p of BREAKTHROUGH_PILLS) expect(known).toContain(p.id);
    expect(known).toContain("thanh-tam-dan");
    expect(known).not.toContain("tay-tuy-dan");
  });

  it("phá đảo lần đầu chắc chắn ra, đúng cấp giới, không trùng, hết thì thôi", () => {
    const rng = Rng.fromSeed("dan-phuong");
    const found: string[] = [];
    for (;;) {
      const id = bossRecipe(rng, knownRecipes(found), 2, true);
      if (!id) break;
      expect(found).not.toContain(id);
      expect(RECIPE_FIND[id]).toBeLessThanOrEqual(2);
      found.push(id);
    }
    expect(found).toHaveLength(Object.values(RECIPE_FIND).filter((t) => t <= 2).length);
  });

  it("rương dược ra đúng tỉ lệ và không trùng trong một lần mở", () => {
    const rng = Rng.fromSeed("ruong");
    let n = 0;
    for (let i = 0; i < 4000; i++) n += chestRecipes(rng, [], 15, 1).length;
    expect(n / 4000).toBeCloseTo(0.05, 1);
    const many = chestRecipes(rng, [], 15, 5000);
    expect(many).toHaveLength(Object.keys(RECIPE_FIND).length);
    expect(new Set(many).size).toBe(many.length);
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
    // Viên đan văn nằm riêng một dòng, nên cộng lại theo phẩm.
    const qs: Record<string, number> = {};
    for (const p of out.pills) qs[p.quality] = (qs[p.quality] ?? 0) + p.qty;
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
    expect(pillCultivation({ pct: 10, max: 1000 }, "pham", 1000, 0)).toBe(100);
    expect(pillCultivation({ pct: 10, max: 1000 }, "linh", 1000, 0)).toBe(130);
    expect(pillCultivation({ pct: 10, max: 1000 }, "pham", 1000, 14)).toBe(80);
    // Cảnh giới cao: chạm mức tối đa, phẩm vẫn nhân tiếp.
    expect(pillCultivation({ pct: 10, max: 1000 }, "pham", 500_000, 0)).toBe(1000);
    expect(pillCultivation({ pct: 10, max: 1000 }, "than", 500_000, 0)).toBe(5000);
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
