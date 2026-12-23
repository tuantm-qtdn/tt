import { describe, expect, it } from "vitest";
import {
  CHARACTERS,
  GAME_DATA,
  computeStats,
  masteryExpFor,
  masteryLevel,
  meridianBlocker,
  meridianPoints,
  meridianTree,
} from "../src/index.ts";

describe("Kinh mạch đồ", () => {
  it("mỗi tu sĩ có ít nhất 25 huyệt", () => {
    for (const c of CHARACTERS)
      expect(meridianTree(c.id, GAME_DATA).length).toBeGreaterThanOrEqual(25);
  });

  it("cấp thông thạo theo giây chơi", () => {
    expect(masteryLevel(0, GAME_DATA)).toBe(0);
    expect(masteryLevel(299, GAME_DATA)).toBe(0);
    expect(masteryLevel(300, GAME_DATA)).toBe(1);
    expect(masteryLevel(masteryExpFor(10, GAME_DATA), GAME_DATA)).toBe(10);
    expect(masteryLevel(1e12, GAME_DATA)).toBe(GAME_DATA.masteryRules.maxLevel);
  });

  it("điểm, thứ tự mở và chỉ số vào trận", () => {
    const tree = meridianTree("kiem-tu", GAME_DATA);
    const node = (id: string) => {
      const n = tree.find((x) => x.id === id);
      if (!n) throw new Error(id);
      return n;
    };
    const exp = masteryExpFor(3, GAME_DATA);
    expect(meridianPoints("kiem-tu", exp, [], GAME_DATA)).toBe(3);
    expect(meridianBlocker(node("trung-phu"), [], 3)).toBe("LOCKED");
    expect(meridianBlocker(node("dan-dien"), [], 3)).toBeNull();
    expect(meridianBlocker(node("dan-dien"), ["dan-dien"], 3)).toBe("OPEN");
    expect(meridianBlocker(node("thien-phu"), ["dan-dien", "trung-phu", "van-mon"], 1)).toBe(
      "POINTS",
    );
    const opened = ["dan-dien", "trung-phu"];
    expect(meridianPoints("kiem-tu", exp, opened, GAME_DATA)).toBe(1);
    const plain = computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA);
    const s = computeStats(
      { realmLevel: 0, buffs: [], meridians: { characterId: "kiem-tu", opened } },
      GAME_DATA,
    );
    expect(s.maxHp).toBe(plain.maxHp + 20);
  });
});
