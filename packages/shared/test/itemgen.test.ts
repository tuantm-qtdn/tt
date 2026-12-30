import { describe, expect, it } from "vitest";
import {
  AFFIXES,
  GAME_DATA,
  GEAR_SLOTS,
  QUALITIES,
  Rng,
  type RunResult,
  computeRunRewards,
  difficultyOf,
  RUN_REWARDS,
  generateItem,
  qualityWeights,
  rollQuality,
  setOf,
} from "../src/index.ts";

describe("phẩm chất đồ rơi", () => {
  it("100.000 lần roll: tỉ lệ từng phẩm lệch dưới 10% tương đối so với bảng", () => {
    const rng = Rng.fromSeed("roll-quality");
    const n = 100_000;
    const counts = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const q = rollQuality(rng, 0, 1);
      counts.set(q, (counts.get(q) ?? 0) + 1);
    }
    for (const q of QUALITIES) {
      const got = (counts.get(q.id) ?? 0) / n;
      expect(Math.abs(got - q.baseDropRate) / q.baseDropRate).toBeLessThan(0.1);
    }
  });

  it("Cơ duyên và độ khó chuyển trọng số khỏi Phàm phẩm, tổng vẫn 100", () => {
    const base = qualityWeights(0, 1);
    const lucky = qualityWeights(20, 1);
    const hard = qualityWeights(0, 3);
    expect(lucky[0]).toBeCloseTo(30);
    expect(hard[0]).toBeCloseTo(44);
    for (const w of [base, lucky, hard]) expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(lucky[6]! / base[6]!).toBeCloseTo(lucky[1]! / base[1]!);
    expect(qualityWeights(999, 1)[0]).toBe(0);
  });
});

describe("sinh đồ", () => {
  it("cùng seed ra cùng món", () => {
    const a = generateItem(Rng.fromSeed("x"), { quality: "dia", itemLevel: 5 });
    const b = generateItem(Rng.fromSeed("x"), { quality: "dia", itemLevel: 5 });
    expect(a).toEqual(b);
  });

  it("số affix theo phẩm, không trùng chỉ số, không trùng chỉ số chính; Thần phẩm có thiên phú", () => {
    const rng = Rng.fromSeed("affix");
    for (const q of QUALITIES) {
      for (const slot of GEAR_SLOTS) {
        for (let i = 0; i < 50; i++) {
          const it = generateItem(rng, { quality: q.id, itemLevel: 3, slot: slot.id });
          expect(it.slot).toBe(slot.id);
          expect(it.affixes).toHaveLength(q.affixCount);
          const stats = it.affixes.map((x) => x.stat);
          expect(new Set(stats).size).toBe(stats.length);
          for (const m of it.main) expect(stats).not.toContain(m.stat);
          expect(it.talent !== null).toBe(q.id === "than");
          for (const x of it.affixes) {
            const def = AFFIXES.find((d) => d.id === x.id)!;
            if (def.slots) expect(def.slots).toContain(slot.id);
          }
        }
      }
    }
  });

  it("chỉ số chính nhân phẩm chất và 1.12^cấp đồ", () => {
    const pham = generateItem(Rng.fromSeed("m"), {
      templateId: "thiet-kiem",
      quality: "pham",
      itemLevel: 0,
    });
    const dia = generateItem(Rng.fromSeed("m"), {
      templateId: "thiet-kiem",
      quality: "dia",
      itemLevel: 10,
    });
    expect(pham.main).toEqual([{ stat: "atk", value: 6 }]);
    expect(dia.main[0]!.value).toBeCloseTo(6 * 2.2 * 1.12 ** 10, 0);
  });
});

describe("đồ trong phần thưởng trận", () => {
  const base: RunResult = {
    status: "victory",
    survivedSec: 960,
    kills: 3800,
    elitesKilled: 4,
    bossKilled: true,
    chestsOpened: 5,
    level: 42,
    finalSkills: [{ id: "ngu-kiem", level: 8 }],
    damageBySkill: { "ngu-kiem": 1 },
  };
  const ctx = { zone: GAME_DATA.zones[0]!, spiritRootElements: 3, cultivationBonus: 0 };

  it("boss chắc chắn rơi 2 món, tinh anh và rương có thể rơi thêm", () => {
    const r = computeRunRewards(Rng.fromSeed("drop"), base, ctx);
    expect(r.items.length).toBeGreaterThanOrEqual(2);
    expect(r.items.length).toBeLessThanOrEqual(11);
  });

  it("cấp đồ rơi ngẫu nhiên trong 10 cấp, mỗi giới hoặc độ khó dịch lên 5", () => {
    const zone = (tier: number) => GAME_DATA.zones.find((z) => z.tier === tier)!;
    const bonus = (mode: string) => difficultyOf(mode)?.rules.itemLevelBonus ?? 0;
    for (const [tier, mode, min, max] of [
      [1, "thuong", 1, 5],
      [2, "thuong", 1, 10],
      [1, "tam-ma", 1, 10],
      [3, "thuong", 6, 15],
      [1, "tuyet-dia", 6, 15],
      [4, "thuong", 11, 20],
      [18, "hon-don", 101, 110],
      [19, "thuong", 86, 95],
      [20, "hon-don", 111, 120],
    ] as const) {
      const seen = new Set<number>();
      for (let i = 0; i < 100; i++)
        for (const it of computeRunRewards(Rng.fromSeed(`cap-${i}`), base, {
          ...ctx,
          zone: zone(tier),
          itemLevelBonus: bonus(mode),
        }).items)
          seen.add(it.itemLevel);
      const all = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      expect(
        [...seen].sort((a, b) => a - b),
        `${tier} ${mode}`,
      ).toEqual(all);
    }
  });

  it("hạ boss chắc chắn được một món của bộ thuộc giới đó", () => {
    for (let i = 0; i < 100; i++) {
      const r = computeRunRewards(
        Rng.fromSeed(`bo-${i}`),
        { ...base, elitesKilled: 0, chestsOpened: 0 },
        ctx,
      );
      const set = r.items.map((it) => setOf(it.templateId, GAME_DATA)).find((s) => s !== null);
      expect(set?.zones).toContain(ctx.zone.id);
    }
  });

  it("minQuality chặn phẩm thấp, Cơ duyên vẫn có tác dụng", () => {
    const [plain, lucky] = [qualityWeights(0, 1, "huyen"), qualityWeights(48, 1, "huyen")];
    for (const w of [plain, lucky]) {
      expect(w.slice(0, 2)).toEqual([0, 0]);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    }
    expect(lucky[4]!).toBeGreaterThan(plain[4]!);
    for (let i = 0; i < 50; i++)
      for (const it of computeRunRewards(Rng.fromSeed(`san-${i}`), base, {
        ...ctx,
        minQuality: "huyen",
      }).items)
        expect(["pham", "linh"]).not.toContain(it.quality);
  });

  it("chưa hạ được gì thì mỗi 150 giây sống vẫn được một món, chết sớm hơn thì không", () => {
    const lost = (survivedSec: number) =>
      computeRunRewards(
        Rng.fromSeed("none"),
        {
          ...base,
          status: "dead",
          survivedSec,
          bossKilled: false,
          elitesKilled: 0,
          chestsOpened: 0,
        },
        ctx,
      ).items.length;
    expect(lost(RUN_REWARDS.gear.pitySec - 1)).toBe(0);
    expect(lost(300)).toBe(2);
    expect(lost(480)).toBe(3);
  });

  it("thêm đồ không đổi số linh thạch của cùng seed", () => {
    const a = computeRunRewards(Rng.fromSeed("s"), base, ctx);
    const b = computeRunRewards(
      Rng.fromSeed("s"),
      { ...base, chestsOpened: 0, elitesKilled: 0 },
      ctx,
    );
    expect(a.spiritStones).toBe(b.spiritStones);
  });
});
