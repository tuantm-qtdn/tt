import { describe, expect, it } from "vitest";
import { Rng, enhance, enhanceCost, enhanceFailChance, salvageYield } from "../src/index.ts";

describe("cường hóa", () => {
  it("dưới +10 không thất bại, từ +10 thất bại 5% mỗi cấp", () => {
    expect(enhanceFailChance(0)).toBe(0);
    expect(enhanceFailChance(9)).toBe(0);
    expect(enhanceFailChance(10)).toBeCloseTo(0.05);
    expect(enhanceFailChance(19)).toBeCloseTo(0.5);
  });

  it("tỉ lệ đúng với seed cố định", () => {
    const rng = Rng.fromSeed("enhance");
    let fails = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) if (!enhance(rng, 15).success) fails++;
    expect(fails / n).toBeCloseTo(0.3, 1);
    for (let i = 0; i < 100; i++) expect(enhance(rng, 5)).toEqual({ success: true, level: 6 });
    expect(() => enhance(rng, 20)).toThrow();
  });

  it("thất bại giữ nguyên cấp", () => {
    for (let i = 0; ; i++) {
      const r = enhance(Rng.fromSeed(`f${i}`), 19);
      if (!r.success) {
        expect(r.level).toBe(19);
        break;
      }
    }
  });

  it("giá tăng theo cấp và phẩm; phân giải trả theo phẩm và một nửa đã cường hóa", () => {
    expect(enhanceCost(0, "pham")).toEqual({ tinhThiet: 1, linhThach: 20 });
    expect(enhanceCost(4, "huyen")).toEqual({ tinhThiet: 15, linhThach: 300 });
    expect(salvageYield("pham", 0)).toBe(1);
    expect(salvageYield("than", 0)).toBe(64);
    expect(salvageYield("pham", 3)).toBe(1 + Math.floor((1 + 2 + 3) / 2));
  });
});
