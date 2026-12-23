import { describe, expect, it } from "vitest";
import {
  ENDLESS_SEC,
  GAME_DATA,
  ZONES,
  dailyChallenge,
  elitesSpawnedBy,
  makeCatalog,
  modeRules,
  modeZone,
  spawnBudget,
  validateRunResult,
  vnDate,
} from "../src/index.ts";

const zone = ZONES[0];
if (!zone) throw new Error("thiếu giới");

describe("chế độ chơi (T29)", () => {
  it("ngày theo giờ Việt Nam", () => {
    expect(vnDate(Date.UTC(2026, 11, 23, 16, 59))).toBe("2026-12-23");
    expect(vnDate(Date.UTC(2026, 11, 23, 17, 0))).toBe("2026-12-24");
    expect(vnDate(Date.UTC(2028, 1, 28, 20, 0))).toBe("2028-02-29");
    expect(vnDate(Date.UTC(2000, 0, 1, 0, 0))).toBe("2000-01-01");
  });

  it("Thử thách ngày: cùng ngày luôn ra cùng seed và cùng thử thách", () => {
    const zones = ZONES.map((z) => z.id);
    const chars = GAME_DATA.characters.map((c) => c.id);
    const a = dailyChallenge("2026-12-24", zones, chars);
    expect(dailyChallenge("2026-12-24", zones, chars)).toEqual(a);
    expect(a.seed).toBe("daily-2026-12-24");
    expect(zones).toContain(a.zoneId);
    const days = new Set(
      Array.from(
        { length: 10 },
        (_, i) => dailyChallenge(`2027-01-${10 + i}`, zones, chars).zoneId,
      ),
    );
    expect(days.size).toBeGreaterThan(1);
  });

  it("Tâm ma gấp đôi; Tự tạo đổi mật độ, thời lượng và không thưởng", () => {
    expect(modeRules("tam-ma")).toMatchObject({ hpMult: 2, damageMult: 2, rewardMult: 2 });
    const r = modeRules("tu-tao", { hpMult: 1, speedMult: 1, densityMult: 2, durationSec: 300 });
    const z = modeZone(zone, r);
    expect(z.durationSec).toBe(300);
    expect(z.boss.atSec).toBe(300);
    expect(spawnBudget(z, 300)).toBeCloseTo(
      2 * spawnBudget(modeZone(zone, { ...r, densityMult: 1 }), 300),
      -1,
    );
    expect(r.rewardMult).toBe(0);
  });

  it("Vô tận kéo dài tới một giờ, thêm đợt và tinh anh, không có kết thúc thắng", () => {
    const r = modeRules("vo-tan");
    const z = modeZone(zone, r);
    expect(z.durationSec).toBe(ENDLESS_SEC);
    expect(z.waves.at(-1)?.toSec).toBe(ENDLESS_SEC);
    expect(elitesSpawnedBy(z, 2000)).toBeGreaterThan(elitesSpawnedBy(zone, 900));
    const cat = makeCatalog(GAME_DATA);
    const base = {
      survivedSec: 2000,
      kills: 100,
      elitesKilled: 0,
      bossKilled: true,
      chestsOpened: 1,
      level: 5,
      finalSkills: [{ id: "ngu-kiem", level: 1 }],
      damageBySkill: {},
    };
    const cfg = { zoneId: zone.id, characterId: "kiem-tu", rules: r };
    expect(validateRunResult({ ...base, status: "dead" }, cfg, cat).ok).toBe(true);
    expect(validateRunResult({ ...base, status: "victory" }, cfg, cat).ok).toBe(false);
    // Lịch luyện: 2000 giây là quá thời lượng.
    expect(
      validateRunResult({ ...base, status: "dead" }, { ...cfg, rules: undefined }, cat).ok,
    ).toBe(false);
  });
});
