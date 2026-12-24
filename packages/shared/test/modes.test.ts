import { describe, expect, it } from "vitest";
import {
  cultivationMultOf,
  DIFFICULTIES,
  ENDLESS_SEC,
  GAME_DATA,
  ZONES,
  dailyChallenge,
  difficultyUnlocked,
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
    const a = dailyChallenge("2026-12-24", chars, () => zones);
    expect(dailyChallenge("2026-12-24", chars, () => zones)).toEqual(a);
    expect(a.seed).toBe("daily-2026-12-24");
    expect(zones).toContain(a.zoneId);
    const days = new Set(
      Array.from(
        { length: 10 },
        (_, i) => dailyChallenge(`2027-01-${10 + i}`, chars, () => zones).zoneId,
      ),
    );
    expect(days.size).toBeGreaterThan(1);
  });

  it("độ khó: bậc sau luôn khó hơn và thưởng nhiều hơn bậc trước", () => {
    const rules = [modeRules("thuong"), ...DIFFICULTIES.map((d) => modeRules(d.mode))];
    rules.slice(1).forEach((r, i) => {
      const prev = rules[i];
      if (!prev) return;
      for (const k of ["hpMult", "damageMult", "rewardMult", "lootLuck", "itemLevelBonus"] as const)
        expect(r[k], k).toBeGreaterThan(prev[k]);
      expect(cultivationMultOf(r)).toBeGreaterThan(cultivationMultOf(prev));
      // Tu vi tăng nhiều hơn thưởng chung, để cày giới cũ bằng độ khó cao là đáng.
      expect(cultivationMultOf(r)).toBeGreaterThan(r.rewardMult);
      expect(r.speedMult).toBeGreaterThanOrEqual(prev.speedMult);
      expect(r.eliteExtra).toBeGreaterThanOrEqual(prev.eliteExtra);
      expect(r.bossCooldownMult).toBeLessThanOrEqual(prev.bossCooldownMult);
    });
  });

  it("độ khó mở lần lượt theo từng giới", () => {
    const done = (mode: string, zoneId = "a") => ({ zoneId, mode, cleared: true });
    expect(difficultyUnlocked("tam-ma", "a", [])).toBe(false);
    expect(difficultyUnlocked("tam-ma", "a", [done("leo-thap"), done("thuong", "b")])).toBe(false);
    expect(difficultyUnlocked("tam-ma", "a", [done("thuong")])).toBe(true);
    expect(difficultyUnlocked("tuyet-dia", "a", [done("thuong")])).toBe(false);
    expect(difficultyUnlocked("tuyet-dia", "a", [done("tam-ma")])).toBe(true);
    expect(difficultyUnlocked("tam-ma", "a", [{ ...done("thuong"), cleared: false }])).toBe(false);
  });

  it("Tự tạo đổi mật độ, thời lượng và không thưởng", () => {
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
