import { describe, expect, it } from "vitest";
import { checkGameData, GAME_DATA } from "../src/data/index.ts";
import { skillStatsAt } from "../src/engine/skill-stats.ts";

const nguKiem = GAME_DATA.activeSkills.find((s) => s.id === "ngu-kiem")!;

describe("skillStatsAt", () => {
  it("cấp 1 là base, cấp 8 cộng dồn đủ 7 lần nâng", () => {
    expect(skillStatsAt(nguKiem, 1)).toEqual(nguKiem.base);
    expect(skillStatsAt(nguKiem, 8)).toEqual({
      damage: 1.9,
      cooldown: 1.1,
      amount: 4,
      area: 12,
      speed: 440,
      duration: 1.5,
      pierce: 3,
    });
  });

  it("cấp ngoài khoảng thì báo lỗi", () => {
    expect(() => skillStatsAt(nguKiem, 0)).toThrow(RangeError);
    expect(() => skillStatsAt(nguKiem, 9)).toThrow(RangeError);
  });

  it("checkGameData bắt hồi chiêu cộng dồn về 0", () => {
    const d = JSON.parse(JSON.stringify(GAME_DATA)) as typeof GAME_DATA;
    d.activeSkills[0]!.upgrades[6] = { cooldown: -5 };
    expect(checkGameData(d).some((e) => e.startsWith("ngu-kiem cấp 8: cooldown"))).toBe(true);
  });
});
