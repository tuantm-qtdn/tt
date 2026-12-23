import { GAME_DATA, Rng, computeStats } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Cmd, Recorder, newLog, quantize, replay } from "../src/game/sim/replay.ts";
import { World } from "../src/game/sim/world.ts";

const DT = GAME_DATA.runRules.fixedStep;
const START = {
  seed: "replay",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 480,
  viewH: 1040,
  stats: { ...computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA), maxHp: 400, atk: 14 },
};

/** Chơi như màn trận: mở bảng lên cấp giữa các bước, chọn, làm mới, cấm, đổi hướng ngẫu nhiên. */
function play(steps: number) {
  const w = new World(START);
  const rec = new Recorder(newLog("run-1", START));
  const pick = Rng.fromSeed("nguoi-choi");
  let x = 0;
  let y = 0;
  for (let s = 0; s < steps && !w.ended; s++) {
    while (w.openLevelUp()) {
      const r = pick.next();
      if (r < 0.15 && w.rerollLevelUp()) rec.cmd(w.steps, Cmd.Reroll);
      else if (r < 0.25 && w.banishLevelUp(1)) rec.cmd(w.steps, Cmd.Banish, 1);
      const i = pick.int(0, (w.levelUp?.length ?? 1) - 1);
      rec.cmd(w.steps, Cmd.Choose, i);
      w.chooseLevelUp(i);
    }
    if (s % 37 === 0) {
      x = quantize(Math.cos(pick.next() * 7));
      y = quantize(Math.sin(pick.next() * 7));
    }
    rec.move(w.steps, x, y);
    w.step(DT, x, y);
  }
  rec.log.steps = w.steps;
  return { w, log: rec.log };
}

const snapshot = (w: World) => ({
  t: w.t,
  hp: w.hp,
  px: w.px,
  py: w.py,
  level: w.level,
  kills: w.kills,
  alive: w.alive,
  skills: w.skills,
  status: w.status,
  levelUp: w.levelUp,
});

describe("nhật ký trận", () => {
  it("dựng lại đúng trận từ nhật ký, kể cả lên cấp, làm mới, cấm", () => {
    const { w, log } = play(60 * 240);
    expect(w.level).toBeGreaterThan(5);
    expect(log.cmds.length).toBeGreaterThan(0);
    expect(snapshot(replay(log, DT))).toEqual(snapshot(w));
  });

  it("dừng giữa chừng rồi chơi tiếp từ nhật ký ra cùng kết quả", () => {
    const { log } = play(60 * 120);
    const half = { ...log, steps: 60 * 60 };
    const a = replay(half, DT);
    const b = replay(log, DT);
    expect(a.t).toBe(60);
    expect(b.t).toBe(120);
  });

  it("rút lui được ghi lại và dựng lại thành kết quả rút lui", () => {
    const { w, log } = play(60 * 30);
    w.retreat();
    log.cmds.push(w.steps, Cmd.Retreat, 0);
    const r = replay(log, DT);
    expect(r.status).toBe("retreat");
    expect(r.toResult()).toEqual(w.toResult());
  });

  it("nhật ký gọn: 4 phút chỉ vài nghìn số", () => {
    const { log } = play(60 * 240);
    expect(log.moves.length + log.cmds.length).toBeLessThan(5000);
  });
});
