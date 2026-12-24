import { describe, expect, it } from "vitest";
import {
  activeDaoSeeds,
  computeStats,
  daoSeedGates,
  GAME_DATA,
  pendingDaoSeeds,
} from "../src/index.ts";

const majors = (chosen: string[], realm: number) =>
  pendingDaoSeeds(chosen, realm, GAME_DATA).map((g) => g.realm.major);

describe("Đạo chủng", () => {
  it("8 đại cảnh giới sau Luyện Khí, mỗi cảnh giới ba lựa chọn, mô tả không hỏng", () => {
    const gates = daoSeedGates(GAME_DATA);
    expect(gates).toHaveLength(8);
    for (const g of gates) expect(g.seeds.map((s) => s.path)).toEqual(["cong", "thu", "duyen"]);
    for (const s of GAME_DATA.daoSeeds) expect(s.desc).not.toMatch(/undefined|NaN/);
  });

  it("nợ một lần chọn cho mỗi đại cảnh giới đã qua, cũ nhất trước", () => {
    expect(majors([], 8)).toEqual([]);
    expect(majors([], 9)).toEqual(["truc-co"]);
    expect(majors([], 17)).toEqual(["truc-co", "ket-dan", "nguyen-anh"]);
    expect(majors(["kiem-y-dao-co", "bao-dan"], 17)).toEqual(["nguyen-anh"]);
  });

  it("chỉ tính Đạo chủng của cảnh giới đã tới, mỗi cảnh giới một cái, bỏ mã lạ", () => {
    const all = ["kiem-y-dao-co", "dan-khi-dao-co", "bao-dan", "khong-co"];
    expect(activeDaoSeeds(all, 9, GAME_DATA).map((s) => s.id)).toEqual(["kiem-y-dao-co"]);
    expect(activeDaoSeeds(all, 13, GAME_DATA)).toHaveLength(2);
  });

  it("vào chỉ số trận; phần làm mới, cấm, chọn sẵn, thưởng cộng vào đúng trường", () => {
    const of = (daoSeeds: string[]) =>
      computeStats({ realmLevel: 40, buffs: [], daoSeeds }, GAME_DATA);
    const base = of([]);
    const s = of(["than-thuc", "can-khon-gioi", "thuan-thien", "thien-dao"]);
    expect(s.daoSeeds).toHaveLength(4);
    expect(s).toMatchObject({
      extraRerolls: 2,
      extraBanishes: 2,
      stonesPct: 25,
      extraHerbs: 2,
      startPicks: 2,
      extraChoices: 1,
    });
    // Đạo chủng không cộng thẳng sức mạnh gốc.
    expect([s.atk, s.maxHp, s.damagePct]).toEqual([base.atk, base.maxHp, base.damagePct]);
  });
});
