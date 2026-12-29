import {
  computeStats,
  GAME_DATA,
  makeCatalog,
  NORMAL_RULES,
  TEMPOS,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { recipeStatus } from "../src/pages/PauseLoadout.tsx";
import { Cmd, newLog, Recorder, replay } from "../src/game/sim/replay.ts";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const START = {
  seed: "toc-do",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 480,
  viewH: 1040,
  stats: { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), maxHp: 1e6, atk: 14 },
};
const X2 = TEMPOS.length - 1;

function play(w: World, sec: number) {
  for (let s = 0; s < sec / DT && !w.ended; s++) {
    while (w.openLevelUp()) w.chooseLevelUp(0);
    w.step(DT, 0, 0);
  }
  return w;
}

describe("tăng tốc trận", () => {
  it("x2 đi hết lịch sinh quái trong nửa thời gian, chỉ số gốc giữ nguyên", () => {
    const fast = new World(START);
    fast.setTempo(X2);
    play(fast, 60);
    const slow = play(new World(START), 120);
    expect(fast.t).toBe(60);
    expect(fast.clock).toBe(120);
    expect(fast.spawned).toBe(slow.spawned);
    expect(fast.maxHp).toBe(fast.baseStats.maxHp * (1 + fast.mods.maxHp / 100));
  });

  it("phần bù nhỏ hơn phần khó thêm", () => {
    for (const t of TEMPOS.slice(1)) {
      expect(1 + t.damagePct / 100).toBeLessThan(t.rate);
      expect(1 + t.moveSpeedPct / 100).toBeLessThan(t.monsterSpeed);
    }
  });

  it("tới boss thì về x1 và hết phần bù", () => {
    const w = new World({ ...START, rules: { ...NORMAL_RULES, durationSec: 60 } });
    w.setTempo(X2);
    play(w, 20);
    expect(w.pace).toBe(TEMPOS[X2]);
    play(w, 15);
    expect(w.timeUp).toBe(true);
    expect(w.pace).toBe(TEMPOS[0]);
    const before = { t: w.t, clock: w.clock };
    play(w, 5);
    expect(w.clock - before.clock).toBeCloseTo(w.t - before.t, 5);
  });

  it("đổi tốc độ giữa trận vẫn dựng lại đúng từ nhật ký và qua được kiểm tra của server", () => {
    const w = new World(START);
    const rec = new Recorder(newLog("run-1", START));
    for (let s = 0; s < 60 / DT; s++) {
      while (w.openLevelUp()) {
        rec.cmd(w.steps, Cmd.Choose, 0);
        w.chooseLevelUp(0);
      }
      const i = [0, 2, 1, 2, 0][Math.floor(s / 700)] ?? 0;
      if (w.setTempo(i)) rec.cmd(w.steps, Cmd.Tempo, i);
      w.step(DT, 0, 0);
    }
    rec.log.steps = w.steps;
    const again = replay(rec.log, DT);
    expect(again.toResult()).toEqual(w.toResult());
    expect(again.tempo).toBe(w.tempo);
    w.retreat();
    const r = w.toResult();
    expect(r.survivedSec).toBeGreaterThan(r.playSec ?? 0);
    const cat = makeCatalog(GAME_DATA);
    expect(validateRunResult(r, START, cat).ok).toBe(true);
    expect(validateRunResult({ ...r, playSec: r.survivedSec / 3 }, START, cat).ok).toBe(false);
  });
});

describe("hết giờ đánh boss", () => {
  it("trận tự kết thúc ở mốc tối đa và server vẫn nhận kết quả", () => {
    const w = new World(START);
    const zone = GAME_DATA.zones.find((z) => z.id === START.zoneId)!;
    const max = zone.durationSec + GAME_DATA.runRules.bossFightMaxSec;
    // Nhảy thẳng tới 1 giây trước mốc, khỏi mô phỏng cả 25 phút.
    w.steps = Math.round((max - 1) / DT);
    w.t = max - 1;
    play(w, 3);
    expect(w.status).toBe("retreat");
    const r = w.toResult();
    expect(r.survivedSec).toBe(max);
    expect(validateRunResult(r, START, makeCatalog(GAME_DATA))).toMatchObject({ ok: true });
  });
});

describe("công thức khi tạm dừng", () => {
  const f = GAME_DATA.fusions[0]!;
  it("nói đúng phần còn thiếu", () => {
    const a = (level: number) => [{ id: f.skill, level }];
    const p = [{ id: f.passive, level: 1 }];
    expect(recipeStatus(f, { actives: a(8), passives: p }).rank).toBe(0);
    expect(recipeStatus(f, { actives: a(5), passives: p }).text).toContain("5/8");
    expect(recipeStatus(f, { actives: a(8), passives: [] }).text).toContain("thiếu");
    expect(recipeStatus(f, { actives: [], passives: [] }).rank).toBe(4);
  });
});
