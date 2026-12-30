import { describe, expect, it } from "vitest";
import {
  daoGoalMet,
  GAME_DATA,
  makeCatalog,
  modeRules,
  type RunResult,
  TOWER,
  towerFirstClear,
  towerFloorNo,
  towerFloors,
  towerLimits,
  towerMinSec,
  towerStage,
  towerUnlocked,
  validateRunResult,
  ZONE_LADDER,
  ZONES,
} from "../src/index.ts";

const zone = ZONES[0];
if (!zone) throw new Error("thiếu giới");
const cat = makeCatalog(GAME_DATA);
const check = (r: Partial<RunResult>) =>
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
    { zoneId: zone.id, characterId: "kiem-tu", rules: modeRules("leo-thap") },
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

  it("trọng sau mở khi đã phá trọng ngay dưới", () => {
    const [a, b, c] = ZONE_LADDER.map((z) => z.id) as [string, string, string];
    expect(towerUnlocked(ZONES, [], a)).toBe(true);
    expect(towerUnlocked(ZONES, [], b)).toBe(false);
    expect(towerUnlocked(ZONES, [a], b)).toBe(true);
    expect(towerUnlocked(ZONES, [a], c)).toBe(false);
    expect(towerUnlocked(ZONES, [], "khong-co")).toBe(false);
  });

  it("đủ 20 trọng, 200 tầng theo cấp giới, giới nhánh cũng có trọng", () => {
    expect(ZONE_LADDER.map((z) => towerStage(ZONES, z.id))).toEqual(ZONE_LADDER.map((_, i) => i));
    expect(towerStage(ZONES, "van-kiem-trung")).toBe(6);
    expect(towerStage(ZONES, "hon-don-hai")).toBe(17);
    expect(towerFloorNo(towerStage(ZONES, "con-luan-thien-mon"), TOWER.floors)).toBe(200);
    expect(towerUnlocked(ZONES, ["hon-don-hai"], "kien-moc-than-khu")).toBe(true);
    expect(towerUnlocked(ZONES, ["huyet-hai"], "van-kiem-trung")).toBe(true);
    expect(towerUnlocked(ZONES, ["huyet-hai"], "loi-vuc")).toBe(false);
    // Người đã phá Lôi Vực từ hồi tháp có 9 trọng thì vẫn vào lại được.
    expect(towerUnlocked(ZONES, ["huyet-hai", "loi-vuc"], "loi-vuc")).toBe(true);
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
    expect(check({ floorsCleared: 1, kills: towerLimits(zone, 1).kills + 1 })).toBe(false);
    expect(check({ floorsCleared: 3, elitesKilled: 1 })).toBe(false);
    expect(check({ floorsCleared: 4, elitesKilled: 1 })).toBe(true);
    expect(check({ floorsCleared: 4, bossKilled: true })).toBe(false);
    expect(check({ status: "victory", floorsCleared: 9, bossKilled: true })).toBe(false);
    expect(check({ status: "victory", floorsCleared: 10, bossKilled: true })).toBe(true);
    expect(check({ status: "victory", floorsCleared: 10 })).toBe(false);
  });

  it("vượt tầng nhanh hơn tốc độ yêu thú ra thì bị từ chối", () => {
    const win = { status: "victory", floorsCleared: 10, bossKilled: true } as const;
    expect(check({ ...win, survivedSec: 1, kills: 0, level: 1 })).toBe(false);
    const min = towerMinSec(zone, 10, 0);
    expect(min).toBeGreaterThan(100);
    expect(check({ ...win, survivedSec: min, kills: 0, level: 1 })).toBe(true);
    expect(check({ ...win, survivedSec: min - 2, kills: 0, level: 1 })).toBe(false);
    // Chưa lên tầng nào thì số yêu thú diệt được cũng phải kịp ra.
    expect(towerMinSec(zone, 0, 0)).toBe(0);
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
