import { QUALITIES } from "../src/data/qualities.ts";
import { describe, expect, it } from "vitest";
import {
  GAME_DATA,
  REALMS,
  Rng,
  breakthrough,
  breakthroughChance,
  breakthroughRisk,
  breakthroughTarget,
  computeStats,
  nextGate,
  supportValue,
} from "../src/index.ts";

const full = REALMS[8]!.expToNext;

/** Tìm seed cho ra thành công hoặc thất bại, để test cố định. */
export function seedFor(success: boolean, chance: number): string {
  for (let i = 0; ; i++) {
    const s = `bt-${i}`;
    if (Rng.fromSeed(s).chance(chance) === success) return s;
  }
}

describe("đột phá", () => {
  it("chỉ đột phá được khi đầy tu vi ở bậc ngay trước đại cảnh giới", () => {
    expect(breakthroughTarget(8, full, REALMS)?.name).toBe("Trúc Cơ tầng 1");
    expect(breakthroughTarget(8, full - 1, REALMS)).toBeNull();
    expect(breakthroughTarget(7, 99_999, REALMS)).toBeNull();
    expect(breakthroughTarget(80, 99_999, REALMS)).toBeNull();
    expect(nextGate(0, REALMS)?.level).toBe(9);
    expect(nextGate(9, REALMS)?.level).toBe(18);
  });

  it("tỉ lệ cộng 5% mỗi bậc phẩm đan, tối đa 95%", () => {
    const truc = REALMS[9]!;
    expect(breakthroughChance(truc, "pham")).toBe(0.9);
    expect(breakthroughChance(truc, "linh")).toBeCloseTo(0.95);
    expect(breakthroughChance(truc, "huyen")).toBe(0.95);
    expect(breakthroughChance(REALMS[72]!, "linh")).toBeCloseTo(0.45);
  });

  it("thành công với seed cố định: lên Trúc Cơ, tu vi về 0", () => {
    const out = breakthrough(
      Rng.fromSeed(seedFor(true, 0.9)),
      { realmLevel: 8, cultivationExp: full, pillQuality: "pham" },
      REALMS,
    );
    expect(out).toMatchObject({ success: true, realmLevel: 9, cultivationExp: 0, buffs: [] });
  });

  it("thất bại với seed cố định: mất đúng 20% tu vi, bị Tâm ma −20% sát thương 30 phút", () => {
    const out = breakthrough(
      Rng.fromSeed(seedFor(false, 0.9)),
      { realmLevel: 8, cultivationExp: full, pillQuality: "pham" },
      REALMS,
    );
    expect(out.success).toBe(false);
    expect(out.realmLevel).toBe(8);
    expect(out.lostExp).toBe(Math.floor(full * 0.2));
    expect(out.cultivationExp).toBe(full - Math.floor(full * 0.2));
    expect(out.buffs).toEqual([{ code: "tam-ma", value: -20, minutes: 30 }]);
  });

  it("từ Kết Đan trở đi, thất bại mất 40% tu vi tầng 9", () => {
    const exp = REALMS[17]!.expToNext;
    expect(breakthroughRisk(REALMS[18]!, exp)).toEqual({
      lostExp: Math.floor(exp * 0.4),
      heartDemon: true,
    });
  });

  it("đan hỗ trợ cộng tỉ lệ theo phẩm, vẫn tối đa 95%", () => {
    const doKiep = REALMS[72]!;
    const supports = [
      { code: "ngung-than-dan", quality: "pham" },
      { code: "ti-loi-dan", quality: "linh" },
      { code: "ho-mach-dan", quality: "than" },
    ] as const;
    expect(breakthroughChance(doKiep, "pham", supports)).toBe(0.58);
    expect(breakthroughChance(REALMS[9]!, "pham", supports)).toBe(0.95);
    expect(supportValue({ code: "tu-khi-dan", quality: "pham" })).toBeNull();
  });

  it("Hộ Mạch Đan: thất bại mất ít tu vi hơn, không bị Tâm ma", () => {
    const run = (quality: "pham" | "than") =>
      breakthrough(
        Rng.fromSeed(seedFor(false, 0.9)),
        {
          realmLevel: 8,
          cultivationExp: full,
          pillQuality: "pham",
          supports: [{ code: "ho-mach-dan", quality }],
        },
        REALMS,
      );
    expect(run("pham")).toMatchObject({ success: false, lostExp: Math.floor(full * 0.1) });
    expect(run("pham").buffs).toEqual([]);
    expect(run("than").lostExp).toBe(0);
  });

  it("chưa tới bình cảnh thì báo lỗi", () => {
    expect(() =>
      breakthrough(
        Rng.fromSeed("x"),
        { realmLevel: 3, cultivationExp: 0, pillQuality: "pham" },
        REALMS,
      ),
    ).toThrow();
  });
});

describe("computeStats", () => {
  it("chỉ số gốc tăng theo cảnh giới", () => {
    const a = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const b = computeStats({ realmLevel: 9, buffs: [] }, GAME_DATA);
    expect(a).toMatchObject({ maxHp: 100, atk: 10, damagePct: 0 });
    expect(b.maxHp).toBeGreaterThan(a.maxHp);
    expect(b.atk).toBeGreaterThan(a.atk);
  });

  it("mỗi tầng cộng đều 10% chỉ số gốc và nhân 2% vào chỉ số cuối, không cộng dồn", () => {
    for (const { level, statMultiplier } of REALMS)
      expect(statMultiplier).toBeCloseTo(1 + 0.1 * level, 6);
    const peak = computeStats({ realmLevel: 80, buffs: [] }, GAME_DATA);
    expect(peak).toMatchObject({ maxHp: 2340, atk: 234 });
  });

  it("Tâm ma giảm 20% sát thương", () => {
    expect(
      computeStats({ realmLevel: 0, buffs: [{ code: "tam-ma", value: -20 }] }, GAME_DATA).damagePct,
    ).toBe(-20);
  });
});

describe("computeStats với trang bị", () => {
  const gear = (main: { stat: "atk" | "hp" | "def"; value: number }[], extra = {}) => ({
    templateId: "thiet-kiem",
    enhanceLevel: 0,
    main,
    affixes: [],
    talent: null,
    ...extra,
  });

  it("cộng phẳng rồi nhân %, cường hóa nhân chỉ số chính, đồ thành chỉ số trận", () => {
    const s = computeStats(
      {
        realmLevel: 0,
        buffs: [],
        gear: [
          gear([{ stat: "atk", value: 10 }], { enhanceLevel: 5 }),
          {
            templateId: "ho-tam-kinh",
            enhanceLevel: 0,
            main: [{ stat: "hpPct" as const, value: 10 }],
            affixes: [
              { stat: "hp" as const, value: 20 },
              { stat: "magnet" as const, value: 15 },
              { stat: "might" as const, value: 5 },
              { stat: "def" as const, value: 10 },
            ],
            talent: null,
          },
        ],
      },
      GAME_DATA,
    );
    expect(s.atk).toBe(23);
    expect(s.maxHp).toBe(132);
    expect(s.mods).toEqual({ magnet: 15, armor: 2 });
    expect(s.damagePct).toBe(5);
  });

  it("pháp bảo cho thần thông, Thần phẩm cho thiên phú", () => {
    const s = computeStats(
      {
        realmLevel: 0,
        buffs: [],
        gear: [
          {
            templateId: "hong-lo",
            enhanceLevel: 0,
            main: [],
            affixes: [],
            talent: "than-hanh-bach-bien",
          },
        ],
      },
      GAME_DATA,
    );
    expect(s.extraSkills).toEqual(["lo-hoa-thuan-thanh"]);
    expect(s.skillBoosts).toEqual([]);
    expect(s.talents).toEqual(["than-hanh-bach-bien"]);
    expect(s.mods.moveSpeed).toBe(15);
  });

  it("phẩm pháp bảo càng cao thì chiêu càng mạnh", () => {
    const boosts = QUALITIES.map((q) => {
      const gear = [
        {
          templateId: "hong-lo",
          quality: q.id,
          enhanceLevel: 0,
          main: [],
          affixes: [],
          talent: null,
        },
      ];
      const s = computeStats({ realmLevel: 0, buffs: [], gear }, GAME_DATA);
      return s.skillBoosts?.find((b) => b.id === "lo-hoa-thuan-thanh")?.damagePct ?? 0;
    });
    expect(boosts[0]).toBe(0);
    for (let i = 1; i < boosts.length; i++) expect(boosts[i]).toBeGreaterThan(boosts[i - 1] ?? 0);
  });
});
