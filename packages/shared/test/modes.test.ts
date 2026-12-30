import { describe, expect, it } from "vitest";
import {
  cultivationMultOf,
  DIFFICULTIES,
  ENDLESS_SEC,
  endlessBossesBy,
  endlessPower,
  GAME_DATA,
  NORMAL_RULES,
  RUN_REWARDS,
  ZONE_LADDER,
  ZONES,
  dailyChallenge,
  difficultyUnlocked,
  elitesSpawnedBy,
  makeCatalog,
  modeRules,
  modeZone,
  qualityWeights,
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

  it("phá đảo giới A ở độ khó X mở A ở X+1 và Lịch luyện ở giới B kế tiếp", () => {
    const [a = "", b = "", c = ""] = ZONE_LADDER.map((z) => z.id);
    const done = (mode: string, zoneId = a) => ({ zoneId, mode, cleared: true });
    const open = (mode: string, zoneId: string, ...p: ReturnType<typeof done>[]) =>
      difficultyUnlocked(mode, zoneId, p);
    expect(open("thuong", a)).toBe(true);
    expect(open("tam-ma", a)).toBe(false);
    expect(open("thuong", b)).toBe(false);
    expect(open("vo-tan", b)).toBe(false);

    expect(open("tam-ma", a, done("thuong"))).toBe(true);
    expect(open("tuyet-dia", a, done("thuong"))).toBe(false);
    expect(open("thuong", b, done("thuong"))).toBe(true);
    expect(open("vo-tan", b, done("thuong"))).toBe(true);
    expect(open("tam-ma", b, done("thuong"))).toBe(false);
    expect(open("thuong", c, done("thuong"))).toBe(false);

    // Độ khó mỗi giới leo riêng: phá Tâm ma ở giới đầu chỉ mở Lịch luyện ở giới kế.
    expect(open("thuong", b, done("tam-ma"))).toBe(true);
    expect(open("tam-ma", b, done("tam-ma"))).toBe(false);
    expect(open("tam-ma", b, done("tam-ma"), done("thuong", b))).toBe(true);
    expect(open("tuyet-dia", b, done("tam-ma", c))).toBe(false);
    // Bậc đã phá theo luật cũ (nhảy cóc Lịch luyện) vẫn mở, và mở các bậc dưới nó.
    expect(open("tam-ma", b, done("tam-ma", b))).toBe(true);
    expect(open("thuong", b, done("tam-ma", b))).toBe(true);
    expect(open("tuyet-dia", b, done("tam-ma", b))).toBe(true);
    // Chưa phá đảo, hay chế độ khác, thì không tính.
    expect(open("tam-ma", a, { ...done("thuong"), cleared: false })).toBe(false);
    expect(open("thuong", b, done("leo-thap"))).toBe(false);
  });

  it("lên một độ khó ngang lên một giới", () => {
    const boss = ZONE_LADDER.map((z) => GAME_DATA.monsters.find((m) => m.id === z.boss.id));
    const steps = DIFFICULTIES.map((d) => modeRules(d.mode));
    [NORMAL_RULES, ...steps].slice(0, -1).forEach((r, i) => {
      const next = steps[i] ?? r;
      for (const k of ["hpMult", "damageMult"] as const) {
        expect(next[k] / r[k]).toBeGreaterThanOrEqual(2);
        expect(next[k] / r[k]).toBeLessThanOrEqual(3);
      }
      expect(next.itemLevelBonus - r.itemLevelBonus).toBe(RUN_REWARDS.gear.itemLevelPerTier);
    });
    // Độ khó càng cao càng ít Phàm phẩm.
    const pham = steps.map((r) => qualityWeights(r.lootLuck, 1, r.minQuality)[0] ?? 0);
    expect(pham).toEqual([...pham].sort((a, b) => b - a));
    expect(pham.at(-1)).toBeLessThan(5);
    // Và càng dễ ra Thiên phẩm trở lên.
    const top = steps.map((r) =>
      qualityWeights(r.lootLuck, 1, r.minQuality)
        .slice(4)
        .reduce((a, b) => a + b, 0),
    );
    for (let i = 1; i < top.length; i++) expect(top[i]!).toBeGreaterThan(top[i - 1]!);
    expect(steps.map((r) => r.minQuality)).toEqual(["pham", "linh", "linh", "huyen"]);
    // Đặc tính riêng của boss làm lệch một chút.
    for (let i = 1; i < boss.length; i++) {
      const hp = (boss[i]?.hp ?? 0) / (boss[i - 1]?.hp ?? 1);
      expect(hp, ZONE_LADDER[i]?.name).toBeGreaterThan(2);
      expect(hp, ZONE_LADDER[i]?.name).toBeLessThan(3.6);
    }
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
    // Tinh anh và boss mạnh cùng nhịp với yêu thú thường, mốc ×1 là đợt cuối của Lịch luyện.
    expect(endlessPower(z, 899)).toEqual({ hp: 1, damage: 1 });
    expect(endlessPower(z, 600).hp).toBeLessThan(1);
    expect(endlessPower(z, 1800).hp).toBeGreaterThan(endlessPower(z, 1200).hp);
    expect(z.elites.slice(0, zone.elites.length)).toEqual(zone.elites);
    const late = z.elites.slice(zone.elites.length).map((e) => e.hpScale ?? 0);
    expect(late[0]).toBeGreaterThan(1);
    expect(late).toEqual([...late].sort((x, y) => x - y));
    expect([599, 600, 1999, 3600, 4200].map(endlessBossesBy)).toEqual([0, 1, 3, 6, 6]);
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
    // Boss ngoài con đầu tiên tính như tinh anh, nên trần tinh anh nới theo số lượt boss.
    const most = elitesSpawnedBy(z, 2000) + 3;
    const many = { ...base, status: "dead", kills: 5000, level: 30 };
    expect(validateRunResult({ ...many, elitesKilled: most }, cfg, cat).ok).toBe(true);
    expect(validateRunResult({ ...many, elitesKilled: most + 1 }, cfg, cat).ok).toBe(false);
    // Lịch luyện: 2000 giây là quá thời lượng.
    expect(
      validateRunResult({ ...base, status: "dead" }, { ...cfg, rules: undefined }, cat).ok,
    ).toBe(false);
  });
});
