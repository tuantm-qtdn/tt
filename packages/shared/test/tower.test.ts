import { describe, expect, it } from "vitest";
import {
  daoGoalMet,
  GAME_DATA,
  makeCatalog,
  modeRules,
  type RunResult,
  TOWER,
  TOWER_DOORS,
  towerDoors,
  towerFirstClear,
  towerFloorNo,
  towerFloors,
  towerLimits,
  towerMinSec,
  towerFloorAt,
  towerHeight,
  towerInStage,
  towerNodeBlocker,
  towerPath,
  towerPerks,
  towerRewarded,
  towerSeals,
  towerStage,
  towerTreeSpent,
  TOWER_NODES,
  metaCost,
  SKIP_DOOR,
  computeStats,
  withTowerTree,
  validateRunResult,
  ZONE_LADDER,
  ZONES,
} from "../src/index.ts";

const zone = ZONES[0];
if (!zone) throw new Error("thiếu giới");
const cat = makeCatalog(GAME_DATA);
const path = (cleared: number, doors?: string[]) => towerPath(ZONES, cleared, { doors }).floors;
const limits = (cleared: number, doors?: string[]) => towerLimits(path(cleared, doors));
const FULL = TOWER_NODES.map((n) => ({ nodeId: n.id, level: n.maxLevel }));
const check = (r: Partial<RunResult>, seed?: string) =>
  validateRunResult(
    {
      status: "dead",
      survivedSec: 200,
      kills: 100,
      elitesKilled: 0,
      bossKilled: false,
      chestsOpened: 0,
      level: 5,
      finalSkills: [{ id: "ngu-kiem", level: 1 }],
      damageBySkill: {},
      ...r,
    },
    { zoneId: zone.id, characterId: "kiem-tu", rules: modeRules("leo-thap"), seed },
    cat,
  ).ok;

describe("Thông Thiên Tháp", () => {
  it("mọi trọng có 10 tầng, tầng 5 boss, tầng 10 boss tinh anh, yêu thú đều có thật", () => {
    for (const z of ZONES) {
      const floors = towerFloors(z);
      expect(floors.map((f) => f.floor)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(floors.filter((f) => f.boss).map((f) => [f.floor, f.boss?.elite])).toEqual([
        [5, false],
        [10, true],
      ]);
      for (const f of floors) {
        for (const m of f.monsters)
          expect(GAME_DATA.monsters.find((x) => x.id === m.id)?.tier).toBe("normal");
        for (const g of f.guards)
          expect(GAME_DATA.monsters.find((x) => x.id === g.id)?.tier).toBe("elite");
      }
    }
    expect(towerFloorNo(1, 3)).toBe(13);
  });

  it("leo liền qua các trọng: tầng 11 là tầng đầu của giới thứ hai, quá đỉnh thì hết", () => {
    expect(towerHeight(ZONES)).toBe(200);
    expect(towerFloorAt(ZONES, 11)).toMatchObject({ floor: 1, zoneId: ZONE_LADDER[1]?.id });
    expect(towerFloorAt(ZONES, 201)).toBeNull();
    expect([0, 1, 2].map((s) => towerInStage(13, s))).toEqual([10, 3, 0]);
  });

  it("đủ 20 trọng, 200 tầng theo cấp giới, giới nhánh cũng có trọng", () => {
    expect(ZONE_LADDER.map((z) => towerStage(ZONES, z.id))).toEqual(ZONE_LADDER.map((_, i) => i));
    expect(towerStage(ZONES, "van-kiem-trung")).toBe(6);
    expect(towerStage(ZONES, "hon-don-hai")).toBe(17);
    expect(towerFloorNo(towerStage(ZONES, "con-luan-thien-mon"), TOWER.floors)).toBe(200);
  });

  it("thưởng lần đầu chỉ tính tầng mới, nhân cấp giới", () => {
    const fc = TOWER.firstClear;
    expect(towerFirstClear({ tier: 2 }, 3, 5)).toEqual({
      floors: 2,
      spiritStones: 2 * (fc.normal.spiritStones + fc.boss.spiritStones),
      insight: fc.boss.insight,
    });
    expect(towerFirstClear({ tier: 2 }, 5, 3).floors).toBe(0);
  });

  it("kiểm kết quả theo số tầng đã vượt", () => {
    expect(check({ floorsCleared: 2 })).toBe(true);
    expect(check({})).toBe(false);
    expect(check({ floorsCleared: 1, kills: limits(1).kills + 1 })).toBe(false);
    const elites = limits(4).elites;
    expect(check({ floorsCleared: 4, elitesKilled: elites })).toBe(true);
    expect(check({ floorsCleared: 4, elitesKilled: elites + 1 })).toBe(false);
    expect(check({ floorsCleared: 4, bossKilled: true })).toBe(false);
    // Qua tầng 10 thì lượt leo chưa hết; chỉ lên đỉnh mới là thắng.
    expect(check({ floorsCleared: 10, bossKilled: true, survivedSec: 400 })).toBe(true);
    expect(
      check({ status: "victory", floorsCleared: 10, bossKilled: true, survivedSec: 400 }),
    ).toBe(false);
  });

  it("ba cửa khác nhau trước tầng 2 tới 9 mỗi trọng, cùng seed ra như nhau", () => {
    const seen = new Set<string>();
    for (const seed of ["a", "b", "c", "d", "e"])
      for (let no = 1; no <= 20; no++) {
        const floor = ((no - 1) % 10) + 1;
        const doors = towerDoors(seed, no);
        expect(new Set(doors).size).toBe(floor === 1 || floor === 10 ? 0 : TOWER.doors);
        expect(towerDoors(seed, no)).toEqual(doors);
        if (floor === TOWER.bossFloor) expect(doors.every((d) => d.boss)).toBe(true);
        doors.forEach((d) => seen.add(d.id));
      }
    expect(seen.size).toBe(TOWER_DOORS.length + 1);
  });

  it("trọng đã phá thì ít yêu thú, ít cửa hơn nhưng linh khí vẫn đủ", () => {
    const known = towerPerks([], 1);
    const at = [2, 3, 4, 5, 6, 7, 8, 9].filter((no) => towerDoors("a", no, known).length > 0);
    expect(at).toEqual(TOWER.known.doorFloors);
    expect(towerDoors("a", 12, known)).toHaveLength(TOWER.doors);
    const [half, whole] = [towerFloorAt(ZONES, 3, null, known), towerFloorAt(ZONES, 3)];
    if (!half || !whole) throw new Error("thiếu tầng");
    expect(half.count).toBeLessThan(whole.count);
    expect(half.count * half.xpMult).toBeCloseTo(whole.count, -1);
  });

  it("cửa đổi đúng tầng sau cửa, trần kiểm kết quả đổi theo", () => {
    const plain = path(2);
    const crowd = path(2, ["bay-dan"]);
    expect(crowd[1]?.count).toBeGreaterThan(plain[1]?.count ?? 0);
    expect(crowd[2]).toEqual(plain[2]);
    expect(limits(1, ["bay-dan"]).kills).toBeGreaterThan(limits(1).kills);
    expect(limits(1, ["tinh-anh"]).elites).toBe(limits(1).elites + 3);
  });

  it("Cửa Phi Thăng bỏ qua tầng, không qua tầng boss tinh anh, không cho Tháp ấn tầng bỏ qua", () => {
    const perks = towerPerks(FULL);
    const seed = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "k"].find((s) =>
      towerDoors(s, 2, perks).some((d) => d.id === SKIP_DOOR),
    );
    if (!seed) throw new Error("không seed nào có cửa");
    const door = towerDoors(seed, 2, perks).find((d) => d.id === SKIP_DOOR);
    const to = 2 + TOWER.skip.floors + 3;
    expect(door?.to).toBe(to);
    expect(door?.gift.picks).toBe(to - 2);
    const walk = towerPath(ZONES, to, { seed, perks, doors: [SKIP_DOOR] });
    expect(walk.issues).toEqual([]);
    expect(walk.floors.map((f) => f.no)).toEqual([1, to, to + 1]);
    expect(towerPath(ZONES, 3, { seed, perks, doors: [SKIP_DOOR] }).issues).not.toEqual([]);
    for (let no = 2; no < 10; no++)
      for (const d of towerDoors("xa", no, perks)) if (d.to) expect(d.to).toBeLessThanOrEqual(10);
  });

  it("cửa không hiện ra, hoặc chọn trước khi lên tới, thì bị từ chối", () => {
    const seed = "kiem-cua";
    const offered = towerDoors(seed, 2).map((d) => d.id);
    const missing = TOWER_DOORS.find((d) => !offered.includes(d.id))?.id ?? "";
    expect(check({ floorsCleared: 1, kills: 40, doors: offered.slice(0, 1) }, seed)).toBe(true);
    expect(check({ floorsCleared: 1, doors: [missing] }, seed)).toBe(false);
    expect(check({ floorsCleared: 0, kills: 10, doors: offered.slice(0, 1) }, seed)).toBe(false);
    expect(check({ floorsCleared: 1, doors: ["khong-co"] })).toBe(false);
  });

  it("thưởng theo trọng cao nhất đã phá, chỉ tính yêu thú, tinh anh và rương tới trần", () => {
    const r = { elitesKilled: 30, chestsOpened: 30, kills: 5000, survivedSec: 60, status: "dead" };
    const low = towerRewarded(ZONES, { ...r, floorsCleared: 9 } as RunResult);
    expect(low.zone.id).toBe(ZONE_LADDER[0]?.id);
    expect(low.result).toMatchObject({
      status: "dead",
      kills: TOWER.rewardKillsPerMin,
      elitesKilled: TOWER.rewardElites,
      chestsOpened: TOWER.rewardChests,
    });
    const high = towerRewarded(ZONES, { ...r, floorsCleared: 27 } as RunResult);
    expect(high.zone.id).toBe(ZONE_LADDER[1]?.id);
    expect(high.result.status).toBe("victory");
  });

  it("vượt tầng nhanh hơn tốc độ yêu thú ra thì bị từ chối", () => {
    const win = { floorsCleared: 10, bossKilled: true } as const;
    expect(check({ ...win, survivedSec: 1, kills: 0, level: 1 })).toBe(false);
    const min = towerMinSec(path(10), 10, 0);
    expect(min).toBeGreaterThan(60);
    expect(check({ ...win, survivedSec: min, kills: 0, level: 1 })).toBe(true);
    expect(check({ ...win, survivedSec: min - 2, kills: 0, level: 1 })).toBe(false);
    // Chưa lên tầng nào thì số yêu thú diệt được cũng phải kịp ra.
    expect(towerMinSec(path(0), 0, 0)).toBe(0);
    expect(check({ floorsCleared: 0, kills: 38, survivedSec: 2, level: 1 })).toBe(false);
  });

  it("phá trọng tháp không tính là phá đảo giới cho Đạo tâm", () => {
    const c = GAME_DATA.daoTam.find((x) => x.goal.kind === "clear");
    if (c?.goal.kind !== "clear") throw new Error("thiếu thử thách");
    const run = {
      characterId: c.characterId,
      zoneId: c.goal.zoneId,
      result: { status: "victory" } as RunResult,
    };
    expect(daoGoalMet(c, { ...run, mode: "thuong" })).toBe(true);
    expect(daoGoalMet(c, { ...run, mode: "leo-thap" })).toBe(false);
  });
});

describe("Tháp đồ", () => {
  it("mỗi nút một mã riêng, nút trước đều có thật, tẩy thì hoàn đủ", () => {
    const ids = TOWER_NODES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const n of TOWER_NODES) for (const q of n.requires) expect(ids).toContain(q);
    expect(ids.filter((id) => GAME_DATA.metaNodes.some((m) => m.id === id))).toEqual([]);
    const [root, next] = TOWER_NODES;
    if (!root || !next) throw new Error("thiếu nút");
    expect(towerNodeBlocker(next, [])).toBe("LOCKED");
    expect(towerNodeBlocker(next, [{ nodeId: root.id, level: 1 }])).toBeNull();
    expect(towerNodeBlocker(root, FULL)).toBe("MAX");
    expect(towerTreeSpent([{ nodeId: root.id, level: 2 }])).toBe(
      metaCost(root, 0) + metaCost(root, 1),
    );
  });

  it("nâng cây thì mạnh lên, boss yếu đi, nhiều Tháp ấn hơn", () => {
    const base = computeStats({ realmLevel: 10, buffs: [] }, GAME_DATA);
    expect(withTowerTree(base, [])).toMatchObject({ atk: base.atk, maxHp: base.maxHp });
    const up = withTowerTree(base, FULL);
    expect(up.atk).toBeGreaterThan(base.atk);
    expect(up.maxHp).toBeGreaterThan(base.maxHp);
    expect(up.bossDamage).toBeGreaterThan(base.bossDamage);
    expect(up.secrets).toContainEqual({ kind: "revive", hpPct: 50 });
    const perks = towerPerks(FULL);
    const boss = (p?: typeof perks) => towerFloorAt(ZONES, 10, null, p)?.boss?.hpMult ?? 0;
    expect(boss(perks)).toBeLessThan(boss());
    expect(towerSeals(towerPath(ZONES, 10, { perks }).floors, 10)).toBeGreaterThan(
      towerSeals(path(10), 10),
    );
  });
});
