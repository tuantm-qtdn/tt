import { computeStats, ELITE_MOVES, GAME_DATA, modeRules } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const bare = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
const R = ELITE_MOVES.resist;

/** Tầng tháp có một tinh anh đứng cách tu sĩ `gap` pixel, tu sĩ không có thần thông. */
function duel(gap = 250, mode: "leo-thap" | "thuong" = "leo-thap"): { w: World; i: number } {
  const w = new World({
    seed: "tinh-anh",
    zoneId: "thanh-van-son",
    characterId: "the-tu",
    viewW: 400,
    viewH: 800,
    stats: { ...bare, maxHp: 1e6 },
    rules: modeRules(mode),
  });
  w.skills = { ...w.skills, actives: [], passives: [] };
  w.refreshStats();
  const m = GAME_DATA.monsters.find((x) => x.id === "thu-linh");
  if (!m) throw new Error("thiếu tinh anh");
  return { w, i: w.addMonster(m, w.px + gap, w.py) };
}
/** Chạy `sec` giây, dọn yêu thú thường mỗi bước. */
function run(w: World, sec: number, dir: (t: number) => [number, number] = () => [0, 0]): void {
  for (let k = 0; k < sec / DT; k++) {
    w.killWithin(Infinity, true);
    w.step(DT, ...dir(w.t));
  }
}

describe("đòn chủ động của tinh anh", () => {
  it("đứng yên thì trúng đòn từ xa, chạy liên tục thì né được", () => {
    const still = duel();
    run(still.w, 6);
    expect(still.w.hitsTaken).toBeGreaterThanOrEqual(2);
    const moving = duel();
    run(moving.w, 6, (t) => [Math.cos(t), Math.sin(t)]);
    expect(moving.w.hitsTaken).toBe(0);
  });

  it("choáng liên tục vẫn ra đòn được, boss không choáng", () => {
    const { w, i } = duel();
    let stunned = 0;
    for (let k = 0; k < 8 / DT; k++) {
      w.killWithin(Infinity, true);
      w.stunMonster(i, 1);
      w.step(DT, 0, 0);
      if ((w.mstun[i] ?? 0) > 0) stunned += DT;
    }
    expect(stunned).toBeLessThan(8 * 0.2);
    expect(w.hitsTaken).toBeGreaterThanOrEqual(2);
  });

  it("chậm nặng mấy tinh anh vẫn đi được phần tốc độ tối thiểu", () => {
    const { w, i } = duel(300);
    const speed = w.monsterTypes[w.mtype[i] ?? 0]?.speed ?? 0;
    const [x, y] = [w.mx[i] ?? 0, w.my[i] ?? 0];
    w.slowMonster(i, 90, 9);
    run(w, 0.3);
    const walked = Math.hypot(x - (w.mx[i] ?? 0), y - (w.my[i] ?? 0));
    expect(walked).toBeGreaterThan(speed * R.eliteSpeed * 0.3 * 0.95);
  });

  it("đang ngắm để lao thì không choáng, không bị hút", () => {
    const { w, i } = duel();
    for (let k = 0; k < 20 / DT && !w.eliteMoves.charging(i); k++) run(w, DT);
    expect(w.eliteMoves.charging(i)).toBe(true);
    w.stunMonster(i, 2);
    expect(w.mstun[i]).toBe(0);
    expect(w.eliteMoves.pullTaken(i, 1)).toBe(0);
  });

  it("ngoài tháp: không ra đòn, choáng và chậm trọn vẹn, hút như cũ", () => {
    const { w, i } = duel(300, "thuong");
    w.stunMonster(i, 9);
    expect(w.mstun[i]).toBe(9);
    expect(w.eliteMoves.slowTaken(i, 0.1)).toBe(0.1);
    expect(w.eliteMoves.pullTaken(i, 0.4)).toBe(0.4);
    w.mstun[i] = 0;
    for (let k = 0; k < 6 / DT; k++) {
      run(w, DT);
      expect(w.eliteMoves.acting(i)).toBe(false);
    }
  });

  it("boss lao tới khi người chơi đứng xa, không lao khi ở gần", () => {
    const { w } = duel(300);
    const boss = GAME_DATA.monsters.find((m) => m.tier === "boss");
    if (!boss) throw new Error("thiếu boss");
    const far = w.addMonster(boss, w.px - 300, w.py);
    w.encounters.bossIndex = far;
    w.encounters.bossMaxHp = boss.hp;
    expect(w.eliteMoves.bossCharge(far)).toBeGreaterThan(0);
    expect(w.eliteMoves.bossCharge(far)).toBe(0);
    const near = duel(300).w;
    const b = near.addMonster(boss, near.px - 80, near.py);
    near.encounters.bossIndex = b;
    expect(near.eliteMoves.bossCharge(b)).toBe(0);
  });
});
