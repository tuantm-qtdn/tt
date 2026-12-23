import { describe, expect, it } from "vitest";
import {
  DAO_TAM,
  GAME_DATA,
  type RunResult,
  computeStats,
  daoGoalMet,
  daoStats,
  newDaoCompletions,
} from "../src/index.ts";

const win: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 3200,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 42,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: {},
  healsPicked: 2,
};
const run = {
  characterId: "kiem-tu",
  zoneId: "thanh-van-son",
  mode: "thuong" as const,
  result: win,
};

describe("Đạo tâm", () => {
  it("50 thử thách, 5 mỗi tu sĩ", () => {
    expect(DAO_TAM).toHaveLength(50);
  });

  it("một trận thắng có thể xong nhiều thử thách; chỉ của đúng tu sĩ, không tính Tự tạo", () => {
    const got = newDaoCompletions(run, [], GAME_DATA).map((c) => c.id);
    expect(got).toEqual(["kiem-tu-nhap-mon", "kiem-tu-bach-chien", "kiem-tu-thong-huyen"]);
    expect(newDaoCompletions(run, ["kiem-tu-nhap-mon"], GAME_DATA)).toHaveLength(2);
    expect(newDaoCompletions({ ...run, mode: "tu-tao" }, [], GAME_DATA)).toEqual([]);
    expect(
      newDaoCompletions({ ...run, characterId: "hoa-phap-tu" }, [], GAME_DATA).map(
        (c) => c.characterId,
      ),
    ).toEqual(["hoa-phap-tu", "hoa-phap-tu", "hoa-phap-tu"]);
  });

  it("không nhặt đan và vô tận", () => {
    const c = DAO_TAM.find((d) => d.id === "hoa-phap-tu-tinh-tam");
    const e = DAO_TAM.find((d) => d.id === "hoa-phap-tu-bat-diet");
    if (!c || !e) throw new Error("thiếu dữ liệu");
    const base = { characterId: "hoa-phap-tu", zoneId: "hoa-diem-son", mode: "thuong" as const };
    expect(daoGoalMet(c, { ...base, result: win })).toBe(false);
    expect(daoGoalMet(c, { ...base, result: { ...win, healsPicked: 0 } })).toBe(true);
    const endless = { ...win, status: "dead" as const, survivedSec: 1300 };
    expect(daoGoalMet(e, { ...base, result: endless })).toBe(false);
    expect(daoGoalMet(e, { ...base, mode: "vo-tan", result: endless })).toBe(true);
  });

  it("bonus vĩnh viễn vào chỉ số trận", () => {
    expect(daoStats("kiem-tu", ["kiem-tu-nhap-mon"], GAME_DATA)).toEqual({ hp: 15 });
    const plain = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const s = computeStats(
      { realmLevel: 0, buffs: [], daoTam: { characterId: "kiem-tu", done: ["kiem-tu-nhap-mon"] } },
      GAME_DATA,
    );
    expect(s.maxHp).toBe(plain.maxHp + 15);
  });
});
