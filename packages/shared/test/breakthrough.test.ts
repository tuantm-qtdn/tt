import { describe, expect, it } from "vitest";
import {
  GAME_DATA,
  REALMS,
  Rng,
  breakthrough,
  breakthroughChance,
  breakthroughTarget,
  computeStats,
  nextGate,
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
    expect(breakthroughTarget(8, full, REALMS)?.name).toBe("Trúc Cơ Sơ kỳ");
    expect(breakthroughTarget(8, full - 1, REALMS)).toBeNull();
    expect(breakthroughTarget(7, 99_999, REALMS)).toBeNull();
    expect(breakthroughTarget(40, 99_999, REALMS)).toBeNull();
    expect(nextGate(0, REALMS)?.level).toBe(9);
    expect(nextGate(9, REALMS)?.level).toBe(13);
  });

  it("tỉ lệ cộng 5% mỗi bậc phẩm đan, tối đa 95%", () => {
    const truc = REALMS[9]!;
    expect(breakthroughChance(truc, "pham")).toBe(0.9);
    expect(breakthroughChance(truc, "linh")).toBeCloseTo(0.95);
    expect(breakthroughChance(truc, "huyen")).toBe(0.95);
    expect(breakthroughChance(REALMS[37]!, "linh")).toBeCloseTo(0.45);
  });

  it("thành công với seed cố định: lên Trúc Cơ, tu vi về 0", () => {
    const out = breakthrough(
      Rng.fromSeed(seedFor(true, 0.9)),
      { realmLevel: 8, cultivationExp: full, pillQuality: "pham" },
      REALMS,
    );
    expect(out).toMatchObject({ success: true, realmLevel: 9, cultivationExp: 0, buffs: [] });
  });

  it("thất bại với seed cố định: mất đúng 20% tu vi, bị Tâm ma −20% sát thương 1 trận", () => {
    const out = breakthrough(
      Rng.fromSeed(seedFor(false, 0.9)),
      { realmLevel: 8, cultivationExp: full, pillQuality: "pham" },
      REALMS,
    );
    expect(out.success).toBe(false);
    expect(out.realmLevel).toBe(8);
    expect(out.lostExp).toBe(Math.floor(full * 0.2));
    expect(out.cultivationExp).toBe(full - Math.floor(full * 0.2));
    expect(out.buffs).toEqual([{ code: "tam-ma", value: -20, runs: 1 }]);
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
    expect(a).toEqual({ maxHp: 100, atk: 10, damagePct: 0 });
    expect(b.maxHp).toBeGreaterThan(a.maxHp);
    expect(b.atk).toBeGreaterThan(a.atk);
  });

  it("Tâm ma giảm 20% sát thương", () => {
    expect(
      computeStats({ realmLevel: 0, buffs: [{ code: "tam-ma", value: -20 }] }, GAME_DATA).damagePct,
    ).toBe(-20);
  });
});
