import {
  computeStats,
  GAME_DATA,
  makeCatalog,
  modeRules,
  TEMPOS,
  TOWER,
  towerDoors,
  towerLimits,
  towerMinSec,
  towerPath,
  towerFloorAt,
  towerPerks,
  SKIP_DOOR,
  validateRunResult,
} from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Cmd, newLog, Recorder, replay } from "../src/game/sim/replay.ts";
import { World } from "../src/game/sim/world.ts";
import { frontier, towerNodesToBuy, towerRows, towerTop } from "../src/pages/ThapPanel.tsx";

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
    w.chooseDoor(0);
    if (killEvery && s % killEvery === 0) w.killWithin(Infinity);
  }
}

/** Đợi hết hoạt ảnh lên tầng. */
function rise(w: World) {
  while (w.rising > 0) w.step(DT, 0, 0);
}

/** Các tầng đã đánh thật, dựng lại từ kết quả như server làm. */
const walked = (w: World, cleared = w.floorsCleared) =>
  towerPath(GAME_DATA.zones, cleared, {
    seed: start.seed,
    doors: w.doors,
  }).floors;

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
    const slack: number[] = [];
    // Diệt sạch mỗi bước: không cách đánh nào nhanh hơn.
    run(
      w,
      () => {
        slack.push(w.clock - towerMinSec(walked(w), w.floorsCleared, w.kills));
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

  it("tầng 5 có phân thân boss, tầng 10 boss tinh anh có khiên và hộ vệ, boss ngã thì đi tiếp", () => {
    const w = new World(start);
    run(w, () => w.floorsCleared === 4 && w.encounters.bossIndex >= 0);
    expect(w.encounters.bossElite).toBe(false);
    run(w, () => w.floorsCleared === 5);
    expect(w.elitesKilled).toBe(towerLimits(walked(w, 4)).elites);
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
    // Boss ngã thì đám còn lại tan, trận không dừng mà sang luôn trọng kế.
    w.step(DT, 0, 0);
    expect(w.alive).toBe(0);
    expect(w.status).toBeNull();
    expect(w.floor?.no).toBe(11);
    expect(w.seals).toBeGreaterThan(0);
    w.retreat();
    const r = w.toResult();
    expect(r.floorsCleared).toBe(10);
    const v = validateRunResult(r, start, makeCatalog(GAME_DATA));
    if (!v.ok) throw new Error(v.issues.join("\n"));
  });

  it("sang trọng mới thì đổi giới lúc màn hình bị che, đồ cũ dọn sạch, chạy lại từ nhật ký vẫn khớp", () => {
    const w = new World(start);
    w.jumpToFloor(10);
    run(w, () => w.floorsCleared === 10);
    expect(w.zone.id).toBe(GAME_DATA.zones[0]?.id);
    run(w, () => w.rising > 0, 0);
    expect(w.rising).toBeLessThanOrEqual(TOWER.riseSec);
    run(w, () => w.rising <= 0 && !w.resting, 0);
    expect(w.zone.id).toBe(towerFloorAt(GAME_DATA.zones, 11)?.zoneId);
    expect(w.floorSpawned).toBeLessThan(10);
  });

  it("lên tầng 200 mới là thắng", () => {
    const w = new World(start);
    w.jumpToFloor(200);
    run(w, () => w.status !== null);
    expect(w.status).toBe("victory");
    expect(w.floorsCleared).toBe(200);
  });

  it("Cửa Phi Thăng: bay thẳng tới tầng đích, được chọn thần thông bù, server nhận", () => {
    const perks = { ...towerPerks([]), skipChance: 100 };
    const w = new World({ ...start, rules: { ...start.rules, perks } });
    for (let s = 0; s < 60 * 120 && !w.doorOffer; s++) {
      w.step(DT, 0, 0);
      w.hp = w.maxHp;
      if (s % 30 === 0) w.killWithin(Infinity);
    }
    const at = w.doorOffer?.findIndex((d) => d.id === SKIP_DOOR) ?? -1;
    const picks = w.pendingLevelUps;
    expect(w.chooseDoor(at)).toBe(true);
    expect(w.floor?.no).toBe(2 + TOWER.skip.floors);
    expect(w.pendingLevelUps - picks).toBe(TOWER.skip.floors);
    run(w, () => w.floorsCleared === 2 + TOWER.skip.floors);
    w.retreat();
    const v = validateRunResult(
      w.toResult(),
      { ...start, rules: { ...start.rules, perks } },
      makeCatalog(GAME_DATA),
    );
    if (!v.ok) throw new Error(v.issues.join("\n"));
  });

  it("đánh một tầng quá lâu thì yêu thú đau dần, không kẹt mãi", () => {
    // Đánh không chết con nào, máu rất dày: đo máu mất mỗi phút.
    const base = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const w = new World({ ...start, stats: { ...base, atk: 1e-6, maxHp: 1e9 } });
    const lost = (sec: number) => {
      const before = w.hp;
      for (let s = 0; s < 60 * sec; s++) w.step(DT, 0, 0);
      return before - w.hp;
    };
    lost(60);
    const calm = lost(60);
    lost(TOWER.rage.afterSec);
    expect(w.floorsCleared).toBe(0);
    expect(calm).toBeGreaterThan(0);
    expect(lost(60)).toBeGreaterThan(calm * 3);
  });

  it("chạy lại từ nhật ký ra đúng tầng và đúng máu", () => {
    const strong = { ...start, stats: computeStats({ realmLevel: 33, buffs: [] }, GAME_DATA) };
    const w = new World(strong);
    const rec = new Recorder(newLog("x", strong));
    for (let s = 0; s < 60 * 90 && !w.ended; s++) {
      const x = s % 240 < 120 ? 1 : -1;
      rec.move(w.steps, x, 0);
      w.step(DT, x, 0);
      if (w.chooseDoor(1)) rec.cmd(w.steps, Cmd.Door, 1);
      while (w.openLevelUp()) {
        rec.cmd(w.steps, 1, 0);
        w.chooseLevelUp(0);
      }
    }
    rec.log.steps = w.steps;
    const again = replay(rec.log, DT);
    expect(w.floorsCleared).toBeGreaterThan(0);
    expect(w.doors.length).toBeGreaterThan(0);
    expect(again.doors).toEqual(w.doors);
    expect(again.floorsCleared).toBe(w.floorsCleared);
    expect(again.hp).toBe(w.hp);
    expect(again.floorLeft).toBe(w.floorLeft);
  });

  /** Trận đang ở tầng 2 với đúng cửa `id`, tầng vừa bắt đầu. */
  function behind(id: string): World {
    for (let n = 0; ; n++) {
      const seed = `cua-${n}`;
      const at = towerDoors(seed, 2).findIndex((d) => d.id === id);
      if (at < 0) continue;
      const w = new World({ ...start, seed });
      for (let s = 0; s < 60 * 120 && !w.doorOffer; s++) {
        w.step(DT, 0, 0);
        w.hp = w.maxHp;
        if (s % 30 === 0) w.killWithin(Infinity);
      }
      expect(w.chooseDoor(at)).toBe(true);
      expect(w.floor?.door?.id).toBe(id);
      rise(w);
      return w;
    }
  }
  const clear = (w: World) => run(w, () => w.floorsCleared === 2);

  it("chưa chọn cửa thì tầng kế chưa bắt đầu", () => {
    const w = new World(start);
    run(w, () => w.floorsCleared === 1);
    for (let s = 0; s < 60 * 10; s++) w.step(DT, 0, 0);
    expect(w.doorOffer).toHaveLength(3);
    expect(w.floorSpawned).toBe(0);
    expect(w.chooseDoor(3)).toBe(false);
    expect(w.chooseDoor(0)).toBe(true);
    rise(w);
    for (let s = 0; s < 60; s++) w.step(DT, 0, 0);
    expect(w.floorSpawned).toBeGreaterThan(0);
  });

  it("Cấm Hồi: máu chỉ giảm, qua tầng thêm lượt chọn", () => {
    const w = behind("cam-hoi");
    w.hp = w.maxHp / 2;
    w.step(DT, 0, 0);
    const hp = w.hp;
    w.hp = w.maxHp;
    w.step(DT, 0, 0);
    expect(w.hp).toBeLessThanOrEqual(hp);
    const [picks, level] = [w.pendingLevelUps, w.level];
    clear(w);
    expect(w.pendingLevelUps - picks).toBe(w.level - level + 1);
  });

  it("Tốc Chiến: kịp giờ thì thêm sát thương, quá giờ thì mất thưởng", () => {
    const fast = behind("toc-chien");
    clear(fast);
    expect(fast.doorGift.might).toBe(8);
    const slow = behind("toc-chien");
    for (let s = 0; s < 60 * 41; s++) {
      slow.step(DT, 0, 0);
      slow.hp = slow.maxHp;
    }
    expect(slow.doorTimeLeft).toBe(0);
    clear(slow);
    expect(slow.doorGift.might).toBe(0);
  });

  it("Tinh Anh, Thiết Giáp, Cuồng Nộ, Lôi Trận: đúng luật", () => {
    const elite = behind("tinh-anh");
    const plain = elite.elitesKilled;
    clear(elite);
    expect(elite.elitesKilled - plain).toBeGreaterThanOrEqual(3);
    const armor = behind("thiet-giap");
    for (let s = 0; s < 60; s++) armor.step(DT, 0, 0);
    expect(armor.mshield.some((v) => v > 0)).toBe(true);
    const rage = behind("cuong-no");
    const max = rage.maxHp;
    clear(rage);
    expect(rage.maxHp).toBeCloseTo(max * 1.08, 3);
    const storm = behind("loi-tran");
    for (let s = 0; s < 60 * 3; s++) storm.step(DT, 0, 0);
    expect(storm.encounters.tleft.some((v) => v > 0) || storm.hitsTaken > 0).toBe(true);
  });

  it("phòng kín: người, yêu thú thường và đồ rơi đều ở trong tường", () => {
    const w = new World(start);
    for (let s = 0; s < 60 * 8; s++) {
      w.step(DT, 1, 0.3);
      w.hp = w.maxHp;
    }
    expect(Math.hypot(w.px, w.py)).toBeLessThanOrEqual(TOWER.roomRadius);
    w.eachMonster((_, x, y) => expect(Math.hypot(x, y)).toBeLessThanOrEqual(TOWER.roomRadius + 1));
    const open = new World({ ...start, rules: modeRules("thuong") });
    for (let s = 0; s < 60 * 8; s++) {
      open.step(DT, 1, 0.3);
      open.hp = open.maxHp;
    }
    expect(Math.hypot(open.px, open.py)).toBeGreaterThan(TOWER.roomRadius);
  });

  it("chế độ khác không có tầng và không gửi floorsCleared", () => {
    const w = new World({ ...start, rules: modeRules("thuong") });
    expect(w.floor).toBeNull();
    expect("floorsCleared" in w.toResult()).toBe(false);
  });

  it("màn Leo tháp: tổng tầng đã vượt, trọng đang chờ phá, số nút Tháp đồ nâng được", () => {
    const base = { mode: "leo-thap", bestTimeSec: null, bestKills: 0 };
    expect(frontier(towerRows([]))?.zoneId).toBe("thanh-van-son");
    const [, second] = GAME_DATA.zones;
    const rows = towerRows([
      { ...base, zoneId: "thanh-van-son", cleared: true, bestFloor: 10 },
      { ...base, zoneId: second?.id ?? "", cleared: false, bestFloor: 3 },
    ]);
    expect(frontier(rows)?.zoneId).toBe(second?.id);
    expect(towerTop(rows)).toBe(13);
    const currencies = { "linh-thach": 0, "ngo-dao": 0, "tinh-thiet": 0, "thap-an": 10 };
    expect(towerNodesToBuy({ towerTree: [], currencies })).toBe(1);
    expect(
      towerNodesToBuy({ towerTree: [{ nodeId: "thap-goc", level: 1 }], currencies }),
    ).toBeGreaterThan(1);
  });
});
