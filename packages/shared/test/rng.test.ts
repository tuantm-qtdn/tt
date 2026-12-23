import { describe, expect, it } from "vitest";
import { Rng } from "../src/engine/rng.ts";

const take = (rng: Rng, n: number) => Array.from({ length: n }, () => rng.nextUint32());

describe("Rng", () => {
  it("cùng seed ra cùng dãy số", () => {
    expect(take(Rng.fromSeed("run-42"), 1000)).toEqual(take(Rng.fromSeed("run-42"), 1000));
    expect(take(Rng.fromSeed(42), 1000)).toEqual(take(Rng.fromSeed(42), 1000));
  });

  it("dãy số cố định qua các phiên bản (đổi thuật toán là vỡ save cũ)", () => {
    expect(take(Rng.fromSeed("tt"), 4)).toMatchInlineSnapshot(`
      [
        1620685257,
        361204851,
        692890372,
        1330207297,
      ]
    `);
  });

  it("seed khác ra dãy khác; số 42 khác chuỗi '42'", () => {
    expect(take(Rng.fromSeed("a"), 8)).not.toEqual(take(Rng.fromSeed("b"), 8));
    expect(take(Rng.fromSeed(42), 8)).not.toEqual(take(Rng.fromSeed("42"), 8));
  });

  it("lưu state rồi khôi phục thì chạy tiếp đúng chỗ", () => {
    const a = Rng.fromSeed("save");
    take(a, 137);
    const b = Rng.fromState(a.state);
    expect(take(b, 100)).toEqual(take(a, 100));
  });

  it("fork cố định theo nhãn và không làm lệch RNG gốc", () => {
    const a = Rng.fromSeed("root");
    const b = Rng.fromSeed("root");
    const fa = a.fork("spawn");
    take(fa, 50);
    expect(take(a, 20)).toEqual(take(b, 20));
    expect(take(Rng.fromSeed("root").fork("spawn"), 10)).toEqual(
      take(Rng.fromSeed("root").fork("spawn"), 10),
    );
    expect(take(Rng.fromSeed("root").fork("spawn"), 10)).not.toEqual(
      take(Rng.fromSeed("root").fork("levelup"), 10),
    );
  });

  it("next nằm trong [0, 1), int nằm trong [min, max] và phủ đủ hai đầu", () => {
    const rng = Rng.fromSeed(1);
    const seen = new Set<number>();
    for (let i = 0; i < 10_000; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      const n = rng.int(-2, 3);
      expect(n).toBeGreaterThanOrEqual(-2);
      expect(n).toBeLessThanOrEqual(3);
      seen.add(n);
    }
    expect([...seen].sort((p, q) => p - q)).toEqual([-2, -1, 0, 1, 2, 3]);
    expect(() => rng.int(3, 1)).toThrow(RangeError);
  });

  it("phân bố đều: 10 ô, 100.000 lần, mỗi ô lệch dưới 3%", () => {
    const rng = Rng.fromSeed("uniform");
    const bins = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < 100_000; i++) bins[Math.floor(rng.next() * 10)]! += 1;
    for (const b of bins) expect(Math.abs(b - 10_000) / 10_000).toBeLessThan(0.03);
  });

  it("weighted theo đúng tỉ lệ và bỏ qua trọng số 0", () => {
    const rng = Rng.fromSeed("w");
    const items = [
      { id: "a", w: 1 },
      { id: "b", w: 0 },
      { id: "c", w: 3 },
    ];
    const count = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 40_000; i++) count[rng.weighted(items, (x) => x.w).id as "a" | "b" | "c"]++;
    expect(count.b).toBe(0);
    expect(count.c / count.a).toBeGreaterThan(2.8);
    expect(count.c / count.a).toBeLessThan(3.2);
    expect(() => rng.weighted([{ w: 0 }], (x) => x.w)).toThrow(RangeError);
  });

  it("shuffle không đổi mảng gốc và giữ đủ phần tử", () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = Rng.fromSeed("s").shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort((p, q) => p - q)).toEqual(src);
    expect(out).toEqual(Rng.fromSeed("s").shuffle(src));
  });
});
