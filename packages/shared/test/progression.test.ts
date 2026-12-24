import { describe, expect, it } from "vitest";
import {
  REALMS,
  Rng,
  SPIRIT_ROOT_WEIGHTS,
  gainCultivation,
  CHARACTERS,
  characterElement,
  ELEMENTS,
  inheritSpiritRoot,
  rollSpiritRoot,
  rootDamagePct,
  spiritRootInfo,
} from "../src/index.ts";

describe("cảnh giới", () => {
  it("có 41 bậc, Luyện Khí 9 tầng rồi 8 cảnh giới 4 giai", () => {
    expect(REALMS).toHaveLength(41);
    expect(REALMS[0]?.name).toBe("Luyện Khí tầng 1");
    expect(REALMS[8]?.name).toBe("Luyện Khí tầng 9");
    expect(REALMS[9]?.name).toBe("Trúc Cơ Sơ kỳ");
    expect(REALMS[40]?.name).toBe("Độ Kiếp Đại viên mãn");
  });

  it("chỉ bậc đầu của đại cảnh giới cần đột phá, tỉ lệ gốc giảm từ 90% xuống 40%", () => {
    const gates = REALMS.filter((r) => r.breakthrough);
    expect(gates.map((r) => r.level)).toEqual([9, 13, 17, 21, 25, 29, 33, 37]);
    expect(gates[0]?.breakthrough).toEqual({ pill: "truc-co-dan", baseChance: 0.9 });
    expect(gates.at(-1)?.breakthrough?.baseChance).toBe(0.4);
  });

  it("tổng tu vi tới đỉnh vài triệu, vẫn là số nguyên an toàn", () => {
    const total = REALMS.reduce((sum, r) => sum + r.expToNext, 0);
    expect(total).toBeGreaterThan(1_000_000);
    expect(total).toBeLessThan(10_000_000);
    expect(REALMS[0]?.expToNext).toBe(300);
  });
});

describe("linh căn", () => {
  it("hợp hay xung với hệ tu sĩ: cùng hệ +10, sinh ra +5, khắc -5, ngũ linh căn luôn +10", () => {
    const own = (e: string) => rootDamagePct([e as never], "kim");
    expect(["kim", "moc", "thuy", "hoa", "tho"].map(own)).toEqual([10, 0, 0, -5, 5]);
    expect(rootDamagePct(["kim", "hoa"], "kim")).toBe(5);
    const all = ELEMENTS.map((e) => e.id);
    for (const e of all) expect(rootDamagePct(all, e)).toBe(10);
  });

  it("chuyển từ linh căn chung: giữ số hệ, có hệ của tu sĩ, không ai bị trừ thêm", () => {
    const rng = Rng.fromSeed("chuyen");
    for (let i = 0; i < 200; i++) {
      const shared = rollSpiritRoot(rng);
      for (const c of CHARACTERS) {
        const own = characterElement(c);
        const mine = inheritSpiritRoot(shared, own).elements;
        expect(mine).toHaveLength(shared.elements.length);
        expect(mine).toContain(own);
        expect(rootDamagePct(mine, own)).toBeGreaterThanOrEqual(
          rootDamagePct(shared.elements, own),
        );
      }
    }
    expect(inheritSpiritRoot({ elements: ["kim"] }, "hoa").elements).toEqual(["hoa"]);
  });

  it("cùng seed ra cùng linh căn", () => {
    expect(rollSpiritRoot(Rng.fromSeed("a"))).toEqual(rollSpiritRoot(Rng.fromSeed("a")));
  });

  it("hệ không trùng, theo thứ tự ngũ hành, tỉ lệ đúng bảng", () => {
    const order = ["kim", "moc", "thuy", "hoa", "tho"];
    const counts: Record<number, number> = {};
    const rng = Rng.fromSeed("phan-bo");
    const n = 20_000;
    for (let i = 0; i < n; i++) {
      const root = rollSpiritRoot(rng);
      const idx = root.elements.map((e) => order.indexOf(e));
      expect(idx).toEqual([...new Set(idx)].sort((a, b) => a - b));
      counts[root.elements.length] = (counts[root.elements.length] ?? 0) + 1;
    }
    const totalWeight = Object.values(SPIRIT_ROOT_WEIGHTS).reduce((a, b) => a + b, 0);
    for (const [k, w] of Object.entries(SPIRIT_ROOT_WEIGHTS)) {
      const expected = w / totalWeight;
      expect(Math.abs((counts[Number(k)] ?? 0) / n - expected)).toBeLessThan(expected * 0.1);
    }
  });

  it("đổi số hệ thành loại và hệ số tu vi", () => {
    expect(spiritRootInfo({ elements: ["hoa"] }).cultivationMultiplier).toBe(2);
    expect(spiritRootInfo({ elements: ["kim", "moc", "thuy"] }).name).toBe("Tam linh căn");
  });
});

it("có sẵn Kiếm tu và Hỏa pháp tu", () => {
  const defaults = CHARACTERS.filter((c) => c.unlock.kind === "default").map((c) => c.id);
  expect(defaults).toEqual(["kiem-tu", "hoa-phap-tu"]);
});

describe("cộng tu vi", () => {
  const exp = (l: number) => REALMS[l]?.expToNext ?? 0;

  it("tự lên giai nhỏ, mang phần dư sang bậc sau", () => {
    const g = gainCultivation(0, 0, exp(0) + exp(1) + 5, REALMS);
    expect(g).toEqual({
      realmLevel: 2,
      cultivationExp: 5,
      levelsGained: 2,
      atBottleneck: false,
      wasted: 0,
    });
  });

  it("dừng ở Luyện Khí tầng 9 vì Trúc Cơ cần đột phá, phần dư bỏ đi", () => {
    const g = gainCultivation(8, 0, exp(8) + 1000, REALMS);
    expect(g).toMatchObject({
      realmLevel: 8,
      cultivationExp: exp(8),
      atBottleneck: true,
      wasted: 1000,
    });
  });

  it("bậc cuối không lên nữa", () => {
    expect(gainCultivation(40, 0, 50, REALMS)).toMatchObject({ realmLevel: 40, wasted: 50 });
  });

  it("không nhận tu vi âm", () => {
    expect(() => gainCultivation(0, 0, -1, REALMS)).toThrow();
  });
});
