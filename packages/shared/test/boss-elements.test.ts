import { describe, expect, it } from "vitest";
import {
  bossBarAt,
  bossBarFill,
  bossElements,
  combatElement,
  endlessBossElements,
  MAX_BOSS_ELEMENTS,
  modeRules,
  ZONE_LADDER,
} from "../src/index.ts";

describe("boss nhiều hệ", () => {
  it("giới dưới 15 một hệ, từ 15 hai hệ, Thiên phạt trở lên ba hệ có Quang hoặc Ám", () => {
    const hard = modeRules("thien-phat").bossExtraElements;
    for (const z of ZONE_LADDER) {
      const easy = bossElements(z, modeRules("thuong").bossExtraElements);
      if (z.tier < 15) {
        expect(easy, z.name).toEqual([combatElement(z)]);
        expect(bossElements(z, hard), z.name).toEqual(easy);
        continue;
      }
      if (z.aspect === "hon-don") {
        expect(easy).toEqual(["quang", "am", "hon-don"]);
        continue;
      }
      expect(easy, z.name).toHaveLength(2);
      const three = bossElements(z, hard);
      expect(new Set(three).size, z.name).toBe(3);
      expect(
        three.some((e) => e === "quang" || e === "am"),
        z.name,
      ).toBe(true);
    }
  });

  it("Vô tận: mỗi lượt thêm một hệ không trùng, lượt cuối kết bằng Hỗn Độn", () => {
    for (const z of ZONE_LADDER)
      for (let turn = 1; turn <= MAX_BOSS_ELEMENTS; turn++) {
        const list = endlessBossElements(z, turn);
        expect(list, z.name).toHaveLength(turn);
        expect(new Set(list).size, z.name).toBe(turn);
        expect(list).toContain(combatElement(z));
        if (turn === MAX_BOSS_ELEMENTS) expect(list.at(-1), z.name).toBe("hon-don");
      }
  });

  it("thanh máu chia đều tổng máu", () => {
    expect([1, 0.7, 0.5, 0.2, 0].map((r) => bossBarAt(r, 2))).toEqual([0, 0, 1, 1, 1]);
    expect(bossBarFill(0.75, 2, 0)).toBe(0.5);
    expect(bossBarFill(0.25, 2, 1)).toBe(0.5);
    expect(bossBarFill(0.9, 1, 0)).toBe(0.9);
  });
});
