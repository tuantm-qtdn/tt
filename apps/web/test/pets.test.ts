import { computeStats, GAME_DATA, type RunPet } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const world = (pets: RunPet[], characterId = "kiem-tu") =>
  new World({
    seed: "linh-sung",
    zoneId: "thanh-van-son",
    characterId,
    viewW: 400,
    viewH: 800,
    stats: { ...computeStats({ realmLevel: 8, buffs: [] }, GAME_DATA), pets },
  });
const pet = (id: string): RunPet => ({ id, quality: "pham", level: 1 });
const run = (w: World, sec: number) => {
  for (let i = 0; i < sec * 60 && !w.ended; i++) w.step(1 / 60, 0, 0);
};

describe("linh sủng trong trận", () => {
  it("có mặt từ đầu, tự đánh và được tính sát thương riêng", () => {
    const w = world([pet("thanh-linh-ho")]);
    expect(w.pets.list).toHaveLength(1);
    expect(w.skills.actives).toHaveLength(1);
    run(w, 30);
    expect(w.damageBySkill.get("thanh-linh-ho")).toBeGreaterThan(0);
  });

  it("Huyền Thủy Xà hồi máu theo nhịp", () => {
    const w = world([pet("huyen-thuy-xa")]);
    w.hp = w.maxHp / 2;
    const p = w.pets.list[0]!;
    p.wait = 0;
    w.pets.update(1 / 60);
    expect(w.hp).toBeCloseTo(w.maxHp / 2 + w.maxHp * 0.01);
  });

  it("Thạch Giáp Trùng làm chậm yêu thú ở gần, trừ boss", () => {
    const w = world([pet("thach-giap-trung")]);
    expect(w.pets.monsterSpeed(50, false)).toBeCloseTo(0.92);
    expect(w.pets.monsterSpeed(50, true)).toBe(1);
    expect(w.pets.monsterSpeed(200, false)).toBe(1);
  });

  it("Hỏa Kỳ Lân vồ trúng thì yêu thú cháy", () => {
    const w = world([pet("hoa-ky-lan")]);
    const type = w.monsterTypes[0]!;
    const i = w.addMonster(type, 20, 0, 1e6);
    w.pets.update(1 / 60);
    run(w, 1);
    expect(w.mburnSec[i]).toBeGreaterThan(0);
  });

  it("cùng seed thì ra cùng kết quả", () => {
    const [a, b] = [world([pet("kim-loi-thu")]), world([pet("kim-loi-thu")])];
    run(a, 20);
    run(b, 20);
    expect(a.toResult()).toEqual(b.toResult());
  });
});
