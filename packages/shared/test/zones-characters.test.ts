import { describe, expect, it } from "vitest";
import {
  CHARACTERS,
  GAME_DATA,
  MAIN_ZONES,
  ZONES,
  ZONE_LADDER,
  characterUnlock,
  computeStats,
  effectiveSkillStats,
  makeCatalog,
  meridianTree,
  runModifiers,
} from "../src/index.ts";

describe("đủ 13 tu sĩ và các giới (T28)", () => {
  it("13 tu sĩ, mỗi người một thần thông khởi đầu khác nhau và có Kinh mạch đồ", () => {
    expect(CHARACTERS).toHaveLength(13);
    expect(new Set(CHARACTERS.map((c) => c.startSkill)).size).toBe(13);
    for (const c of CHARACTERS)
      expect(meridianTree(c.id, GAME_DATA).length).toBeGreaterThanOrEqual(25);
  });

  it("9 giới chính và 11 giới nhánh, mỗi giới 5 thường, 2 tinh anh, 1 boss và một cơ chế riêng", () => {
    expect(MAIN_ZONES).toHaveLength(9);
    expect(ZONES).toHaveLength(20);
    // Giới chính đứng trước, giới nhánh nối sau; thứ tự theo cấp nằm ở ZONE_LADDER.
    expect(ZONES.slice(0, 9)).toEqual(MAIN_ZONES);
    for (const z of ZONES.slice(1)) {
      const ids = new Set(z.waves.flatMap((w) => w.monsters.map((m) => m.id)));
      expect(ids.size).toBe(5);
      expect(new Set(z.elites.map((e) => e.id)).size).toBe(2);
      expect(GAME_DATA.bosses.some((b) => b.id === z.boss.id)).toBe(true);
    }
    expect(new Set(ZONES.slice(1).map((z) => z.mechanic?.kind)).size).toBe(19);
    // Mở dần theo cảnh giới, giới cuối dài 20 phút.
    for (let i = 1; i < MAIN_ZONES.length; i++)
      expect(MAIN_ZONES[i]?.unlockRealm).toBeGreaterThan(MAIN_ZONES[i - 1]?.unlockRealm ?? -1);
    expect(MAIN_ZONES.at(-1)?.durationSec).toBe(1200);
  });

  it("20 giới là một thang: bậc 1 tới 20, giới sau mở muộn hơn, trâu hơn và đánh đau hơn", () => {
    expect(ZONE_LADDER.map((z) => z.tier)).toEqual(ZONE_LADDER.map((_, i) => i + 1));
    const boss = ZONE_LADDER.map((z) => GAME_DATA.monsters.find((x) => x.id === z.boss.id));
    for (let i = 1; i < ZONE_LADDER.length; i++) {
      const name = ZONE_LADDER[i]?.name;
      expect(ZONE_LADDER[i]?.unlockRealm, name).toBeGreaterThan(
        ZONE_LADDER[i - 1]?.unlockRealm ?? 0,
      );
      expect(boss[i]?.hp, name).toBeGreaterThan(boss[i - 1]?.hp ?? Infinity);
      expect(boss[i]?.damage, name).toBeGreaterThan(boss[i - 1]?.damage ?? Infinity);
    }
  });

  it("điều kiện mở khóa", () => {
    const c = (id: string) => {
      const x = CHARACTERS.find((y) => y.id === id);
      if (!x) throw new Error(id);
      return x;
    };
    expect(characterUnlock(c("the-tu"), { realmLevel: 8 }).met).toBe(false);
    expect(characterUnlock(c("the-tu"), { realmLevel: 9 }).met).toBe(true);
    expect(characterUnlock(c("phu-tu"), { realmLevel: 0, elitesKilled: 49 })).toEqual({
      met: false,
      text: "Diệt 50 tinh anh (49/50)",
    });
    expect(characterUnlock(c("dan-tu"), { realmLevel: 0, crafts: 200 }).met).toBe(true);
    expect(characterUnlock(c("phat-tu"), { realmLevel: 0, wins: 59 }).met).toBe(false);
    expect(
      characterUnlock(c("ma-tu"), { realmLevel: 0, clearedZones: ["thien-kiep-dai"] }).met,
    ).toBe(true);
  });

  it("tu sĩ có hai điều kiện: phải đủ cả hai mới mở", () => {
    const hon = CHARACTERS.find((c) => c.id === "hon-don-tu")!;
    const zone = { realmLevel: 80, clearedZones: ["hon-don-hai"] };
    expect(characterUnlock(hon, zone)).toEqual({
      met: false,
      text: "Phá đảo Hỗn Độn Hải; Vượt tầng 150 Thông Thiên Tháp (0/150)",
    });
    expect(characterUnlock(hon, { realmLevel: 80, towerFloor: 150 }).met).toBe(false);
    expect(characterUnlock(hon, { ...zone, towerFloor: 150 }).met).toBe(true);
  });

  it("tháp mở Ngự thú sư; bậc cao cộng cả sinh lực lẫn công", () => {
    const su = CHARACTERS.find((c) => c.id === "ngu-thu-su")!;
    expect(characterUnlock(su, { realmLevel: 80, towerFloor: 59 }).met).toBe(false);
    expect(characterUnlock(su, { realmLevel: 0, towerFloor: 60 }).met).toBe(true);
    const at = (characterId: string) =>
      computeStats({ characterId, realmLevel: 9, buffs: [] }, GAME_DATA);
    expect(at("ma-tu").atk / at("kiem-tu").atk).toBeCloseTo(1.45, 1);
    expect(at("ma-tu").maxHp / at("kiem-tu").maxHp).toBeCloseTo(1.45, 1);
  });

  it("thiên phú: Thể tu thêm sinh lực, Ngự thú sư linh thú mạnh theo cấp", () => {
    const cat = makeCatalog(GAME_DATA);
    const state = {
      actives: [],
      passives: [],
      banished: [],
      rerollsLeft: 0,
      banishesLeft: 0,
      luck: 0,
    };
    const theTu = CHARACTERS.find((x) => x.id === "the-tu");
    expect(runModifiers(state, cat, theTu).maxHp).toBe(15);
    const ngu = CHARACTERS.find((x) => x.id === "ngu-thu-su");
    const ho = cat.actives.get("trieu-linh-ho");
    if (!ho || !ngu) throw new Error("thiếu dữ liệu");
    const mods = runModifiers(state, cat, ngu);
    const at1 = effectiveSkillStats(ho, 1, mods, ngu, 1).damage;
    const at20 = effectiveSkillStats(ho, 1, mods, ngu, 20).damage;
    expect(at20 / at1).toBeCloseTo(1.4 / 1.02, 5);
  });
});
