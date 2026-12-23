import { describe, expect, it } from "vitest";
import {
  AFFIXES,
  GAME_DATA,
  GEAR_SLOTS,
  GEAR_TEMPLATES,
  GOD_TALENTS,
  GameData,
  checkGameData,
} from "../src/index.ts";

const clone = (): GameData => JSON.parse(JSON.stringify(GAME_DATA)) as GameData;

describe("dữ liệu trang bị", () => {
  it("qua Zod schema và checkGameData", () => {
    expect(GameData.safeParse(GAME_DATA).success).toBe(true);
    expect(checkGameData(GAME_DATA)).toEqual([]);
  });

  it("10 nhóm, mỗi nhóm ít nhất 3 mẫu, chỉ số chính đúng bảng mục 1.5", () => {
    expect(GEAR_SLOTS).toHaveLength(10);
    const main = Object.fromEntries(GEAR_SLOTS.map((s) => [s.id, s.main.join("+")]));
    expect(main).toEqual({
      weapon: "atk",
      head: "hp",
      body: "def+hp",
      hands: "atk+crit",
      belt: "hp+def",
      feet: "spd",
      jade: "dodge+luck",
      ring: "critDmg",
      necklace: "hpPct",
      artifact: "",
    });
    for (const s of GEAR_SLOTS)
      expect(GEAR_TEMPLATES.filter((g) => g.slot === s.id).length).toBeGreaterThanOrEqual(3);
  });

  it("ít nhất 15 loại affix, có cả chỉ số trận như tầm hút và số đạn", () => {
    expect(new Set(AFFIXES.map((x) => x.stat)).size).toBeGreaterThanOrEqual(15);
    expect(AFFIXES.some((x) => x.stat === "magnet")).toBe(true);
    expect(AFFIXES.some((x) => x.stat === "amount")).toBe(true);
  });

  it("ít nhất 5 thiên phú Thần phẩm", () => {
    expect(GOD_TALENTS.length).toBeGreaterThanOrEqual(5);
  });

  it("bắt lỗi chỉ số chính sai và pháp bảo thiếu thần thông", () => {
    const d = clone();
    d.gearTemplates[0]!.main = [{ stat: "hp", value: 1 }];
    const art = d.gearTemplates.find((g) => g.slot === "artifact")!;
    delete art.skill;
    const errs = checkGameData(d).join("\n");
    expect(errs).toMatch(/thiet-kiem: chỉ số chính/);
    expect(errs).toMatch(/chỉ pháp bảo mới có thần thông riêng/);
  });

  it("bắt lỗi thiếu mẫu trong một nhóm", () => {
    const d = clone();
    d.gearTemplates = d.gearTemplates.filter((g) => g.id !== "thao-hai");
    expect(checkGameData(d)).toContain("nhóm feet: cần ít nhất 3 mẫu, có 2");
  });
});
