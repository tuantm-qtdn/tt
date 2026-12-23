import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_METRICS,
  ACHIEVEMENTS,
  type AchievementMetric,
  achievementTitle,
  claimableTiers,
  ENDLESS_SEC,
  GAME_DATA,
  MAX_ENHANCE,
  QUALITIES,
  REALMS,
  TECHNIQUE_RULES,
  tierRewards,
  tiersReached,
  tierText,
} from "../src/index.ts";

const get = (id: string) => {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) throw new Error(id);
  return a;
};

describe("dữ liệu thành tựu", () => {
  it("id không trùng, mỗi số liệu đo đúng một thành tựu", () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.map((a) => a.metric).sort()).toEqual([...ACHIEVEMENT_METRICS].sort());
  });

  it("mốc tăng dần, bậc nào cũng có thưởng và mô tả đủ số", () => {
    for (const a of ACHIEVEMENTS) {
      a.tiers.forEach((t, i) => {
        expect(t.goal, a.id).toBeGreaterThan(a.tiers[i - 1]?.goal ?? 0);
        expect(Object.keys(t.reward).length, a.id).toBeGreaterThan(0);
        expect(t.desc ?? a.desc.includes("{n}"), a.id).toBeTruthy();
      });
    }
  });

  it("mốc cuối nằm trong giới hạn của game", () => {
    const max: Partial<Record<AchievementMetric, number>> = {
      zonesCleared: GAME_DATA.zones.length,
      heartDemonsCleared: GAME_DATA.zones.length,
      endlessMinutes: ENDLESS_SEC / 60,
      realm: REALMS.length - 1,
      daoTam: GAME_DATA.daoTam.length,
      characters: GAME_DATA.characters.length,
      meridians: GAME_DATA.meridianTrees.reduce((s, t) => s + t.nodes.length, 0),
      metaLevels: GAME_DATA.metaNodes.reduce((s, m) => s + m.maxLevel, 0),
      techniques: GAME_DATA.techniques.length,
      techniqueLayer: TECHNIQUE_RULES.maxLayer,
      itemTier: QUALITIES.length,
      enhance: MAX_ENHANCE,
    };
    for (const a of ACHIEVEMENTS)
      expect(a.tiers.at(-1)?.goal, a.id).toBeLessThanOrEqual(max[a.metric] ?? Infinity);
  });
});

describe("tính bậc và thưởng", () => {
  it("đạt mốc nào tính mốc đó, cộng dồn các bậc chưa nhận", () => {
    const a = get("tru-yeu");
    expect([999, 1000, 10_000].map((n) => tiersReached(a, n))).toEqual([0, 1, 2]);
    expect(tierRewards(a, 0, 2)).toEqual({ "linh-thach": 700 });
    expect(tierRewards(a, 1, 2)).toEqual({ "linh-thach": 500 });
    expect(tierRewards(a, 2, 2)).toEqual({});
  });

  it("đếm bậc chờ nhận, bỏ qua id lạ", () => {
    expect(
      claimableTiers([
        { id: "tru-yeu", progress: 10_000, claimed: 1 },
        { id: "do-long", progress: 1, claimed: 1 },
        { id: "khong-co", progress: 99, claimed: 0 },
      ]),
    ).toBe(1);
  });

  it("viết tên bậc và mô tả", () => {
    const a = get("tru-yeu");
    const t = a.tiers[1];
    expect(achievementTitle(a, 2)).toBe("Trừ Yêu Vệ Đạo II");
    expect(t && tierText(a, t)).toBe("Diệt 10.000 yêu thú.");
  });
});
