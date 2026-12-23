import { GAME_DATA, makeCatalog, spawnBudget, validateRunResult } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { GEM_CAPACITY, World } from "../src/game/sim/world.ts";

const START = {
  seed: "test",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 200,
  viewH: 400,
};
const DT = GAME_DATA.runRules.fixedStep;

/** Chạy trận bằng input đi vòng tròn và một "vũ khí" giả diệt mọi thứ trong 28 px. */
function play(world: World, seconds: number, onStep?: (w: World) => void) {
  const steps = Math.round(seconds / DT);
  for (let s = 0; s < steps; s++) {
    const a = s / 600;
    world.step(DT, Math.cos(a), Math.sin(a));
    if (s % 6 === 0) world.killWithin(28);
    world.hp = world.maxHp; // giữ sống để chạy đủ 15 phút
    onStep?.(world);
  }
}

const fingerprint = (w: World) => [
  w.t,
  w.px,
  w.py,
  w.kills,
  w.level,
  w.xp,
  w.alive,
  w.gems,
  w.mx[0],
  w.my[5],
];

describe("World", () => {
  it("cùng seed, cùng input thì ra đúng cùng trạng thái", () => {
    const a = new World(START);
    const b = new World(START);
    play(a, 120);
    play(b, 120);
    expect(fingerprint(a)).toEqual(fingerprint(b));
    const c = new World({ ...START, seed: "khac" });
    play(c, 120);
    expect(fingerprint(c)).not.toEqual(fingerprint(a));
  });

  it("chạy đủ 15 phút: sinh đúng trần, không vượt 400 con, không lỗi số, kết quả qua validateRunResult", () => {
    const w = new World(START);
    let maxAlive = 0;
    let maxGems = 0;
    play(w, 900, (x) => {
      if (x.aliveNormal > maxAlive) maxAlive = x.aliveNormal;
      if (x.gems > maxGems) maxGems = x.gems;
    });
    expect(w.timeUp).toBe(true);
    expect(w.spawned).toBe(spawnBudget(w.zone, w.t));
    expect(maxAlive).toBeLessThanOrEqual(GAME_DATA.runRules.maxAliveMonsters);
    expect(maxGems).toBeLessThanOrEqual(GEM_CAPACITY);
    expect(w.kills).toBeGreaterThan(1000);
    expect(w.level).toBeGreaterThan(10);
    for (let i = 0; i < w.capacity; i++) {
      if (w.malive[i]) expect(Number.isFinite(w.mx[i]) && Number.isFinite(w.my[i])).toBe(true);
    }
    const r = validateRunResult(
      {
        status: "retreat",
        survivedSec: w.t,
        kills: w.kills,
        elitesKilled: 0,
        bossKilled: false,
        chestsOpened: 0,
        level: w.level,
        finalSkills: [{ id: "ngu-kiem", level: 1 }],
        damageBySkill: {},
      },
      { zoneId: START.zoneId, characterId: START.characterId },
      makeCatalog(GAME_DATA),
    );
    expect(r).toMatchObject({ ok: true });
  }, 60_000);

  it("đủ 400 con thì cộng máu thay vì sinh thêm", () => {
    const w = new World(START);
    for (let s = 0; s < 60 * 400; s++) {
      w.step(DT, 0, 0);
      w.hp = w.maxHp;
    }
    expect(w.aliveNormal).toBe(GAME_DATA.runRules.maxAliveMonsters);
    expect(w.overflowed).toBeGreaterThan(0);
  }, 60_000);

  it("yêu thú chạm vào thì mất máu, hết máu thì chết và dừng mô phỏng", () => {
    const w = new World(START);
    w.fillTo(50);
    let steps = 0;
    while (!w.dead && steps < 60 * 120) {
      w.step(DT, 0, 0);
      steps++;
    }
    expect(w.dead).toBe(true);
    const t = w.t;
    w.step(DT, 1, 0);
    expect(w.t).toBe(t);
  });

  it("nhặt linh khí thì lên cấp theo đường cong của shared", () => {
    const w = new World(START);
    w.fillTo(30);
    w.killWithin(10_000);
    w.magnetizeAll();
    for (let s = 0; s < 600; s++) w.step(DT, 0, 0);
    expect(w.gems).toBe(0);
    expect(w.level).toBeGreaterThan(1);
    expect(w.pendingLevelUps).toBe(w.level - 1);
  });
});
