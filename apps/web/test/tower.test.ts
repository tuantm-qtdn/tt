import {
  computeStats,
  GAME_DATA,
  makeCatalog,
  modeRules,
  TEMPOS,
  TOWER,
  towerMinSec,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Item, ITEM_CAPACITY } from "../src/game/sim/encounters.ts";
import { newLog, Recorder, replay } from "../src/game/sim/replay.ts";
import { World } from "../src/game/sim/world.ts";
import { nextTowerZone, towerRows, towerTop } from "../src/pages/ThapPanel.tsx";

const DT = GAME_DATA.runRules.fixedStep;
const start = {
  seed: "thap",
  zoneId: "thanh-van-son",
  characterId: "kiem-tu",
  viewW: 390,
  viewH: 800,
  rules: modeRules("leo-thap"),
};

/** Chạy tới khi `done`, giữ người chơi sống, diệt sạch quanh mình mỗi `killEvery` bước. */
function run(w: World, done: () => boolean, killEvery = 30) {
  for (let s = 0; s < 60 * 1200 && !done() && !w.ended; s++) {
    w.step(DT, 0, 0);
    w.hp = w.maxHp;
    if (killEvery && s % killEvery === 0) w.killWithin(Infinity);
  }
}

describe("leo tháp", () => {
  it("chưa diệt hết thì không lên tầng; diệt hết thì nghỉ một nhịp rồi lên", () => {
    const w = new World(start);
    const count = w.floor?.count ?? 0;
    run(w, () => w.floorSpawned === count, 0);
    expect(w.floorSpawned).toBe(count);
    expect(w.floorsCleared).toBe(0);
    const left = w.floorLeft;
    expect(left).toBeGreaterThan(0);
    w.killWithin(Infinity);
    expect(w.floorLeft).toBe(0);
    w.step(DT, 0, 0);
    expect(w.floorsCleared).toBe(1);
    expect(w.floorBreak).toBeCloseTo(TOWER.breakSec);
    const alive = w.alive;
    w.step(DT, 0, 0);
    expect(w.alive).toBe(alive);
  });

  it("người chơi mạnh nhất ở tốc độ cao nhất vẫn không nhanh hơn mức server chặn", () => {
    const w = new World(start);
    w.setTempo(TEMPOS.length - 1);
    const zone = GAME_DATA.zones[0];
    if (!zone) throw new Error("thiếu giới");
    const slack: number[] = [];
    // Diệt sạch mỗi bước: không cách đánh nào nhanh hơn.
    run(
      w,
      () => {
        slack.push(w.clock - towerMinSec(zone, w.floorsCleared, w.kills));
        return w.floorsCleared === 9;
      },
      1,
    );
    expect(w.floorsCleared).toBe(9);
    // Server nới 1 giây.
    expect(Math.min(...slack)).toBeGreaterThan(-0.5);
    // Và mức chặn sát với thực tế, không phải con số cho có.
    expect(slack.at(-1)).toBeLessThan(5);
  });

  it("tầng 5 có phân thân boss, tầng 10 boss tinh anh có khiên và hộ vệ, nhặt rương là phá trọng", () => {
    const w = new World(start);
    run(w, () => w.floorsCleared === 4 && w.encounters.bossIndex >= 0);
    expect(w.encounters.bossElite).toBe(false);
    run(w, () => w.floorsCleared === 5);
    expect(w.elitesKilled).toBe(1);
    expect(w.bossKilled).toBe(false);
    expect(w.encounters.bossIndex).toBe(-1);
    run(w, () => w.floorsCleared === 9 && w.floorBreak <= 0);
    run(w, () => w.encounters.bossIndex >= 0, 0);
    const b = w.encounters.bossIndex;
    expect(w.encounters.bossElite).toBe(true);
    expect(w.mshield[b]).toBeGreaterThan(0);
    expect(w.alive).toBeGreaterThanOrEqual(1 + (w.floor?.guards.length ?? 0));
    w.killMonster(b);
    expect(w.bossKilled).toBe(true);
    // Boss ngã thì đám còn lại tan, không sinh thêm.
    w.step(DT, 0, 0);
    expect(w.alive).toBe(0);
    const enc = w.encounters;
    for (let k = 0; k < ITEM_CAPACITY && !w.ended; k++)
      if (enc.itype[k] === Item.BossChest) [w.px, w.py] = [enc.ix[k] ?? 0, enc.iy[k] ?? 0];
    w.step(DT, 0, 0);
    expect(w.status).toBe("victory");
    const r = w.toResult();
    expect(r.floorsCleared).toBe(10);
    const v = validateRunResult(r, start, makeCatalog(GAME_DATA));
    if (!v.ok) throw new Error(v.issues.join("\n"));
  });

  it("chạy lại từ nhật ký ra đúng tầng và đúng máu", () => {
    const strong = { ...start, stats: computeStats({ realmLevel: 20, buffs: [] }, GAME_DATA) };
    const w = new World(strong);
    const rec = new Recorder(newLog("x", strong));
    for (let s = 0; s < 60 * 45 && !w.ended; s++) {
      const x = s % 240 < 120 ? 1 : -1;
      rec.move(w.steps, x, 0);
      w.step(DT, x, 0);
      while (w.openLevelUp()) {
        rec.cmd(w.steps, 1, 0);
        w.chooseLevelUp(0);
      }
    }
    rec.log.steps = w.steps;
    const again = replay(rec.log, DT);
    expect(w.floorsCleared).toBeGreaterThan(0);
    expect(again.floorsCleared).toBe(w.floorsCleared);
    expect(again.hp).toBe(w.hp);
    expect(again.floorLeft).toBe(w.floorLeft);
  });

  it("chế độ khác không có tầng và không gửi floorsCleared", () => {
    const w = new World({ ...start, rules: modeRules("thuong") });
    expect(w.floor).toBeNull();
    expect("floorsCleared" in w.toResult()).toBe(false);
  });

  it("màn chọn trọng: mở dần, gợi ý trọng chưa phá", () => {
    const base = { mode: "leo-thap", bestTimeSec: null, bestKills: 0 };
    expect(nextTowerZone(towerRows([]))).toBe("thanh-van-son");
    const [, second] = GAME_DATA.zones;
    const rows = towerRows([
      { ...base, zoneId: "thanh-van-son", cleared: true, bestFloor: 10 },
      { ...base, zoneId: second?.id ?? "", cleared: false, bestFloor: 3 },
    ]);
    expect(rows.map((r) => r.open).slice(0, 3)).toEqual([true, true, false]);
    expect(nextTowerZone(rows)).toBe(second?.id);
    expect(towerTop(rows)).toBe(13);
  });
});
