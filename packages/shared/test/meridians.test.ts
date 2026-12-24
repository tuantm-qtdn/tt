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
  it("mỗi tu sĩ có đủ 36 huyệt khác nhau, mở hết vừa trong số điểm tối đa", () => {
    for (const c of CHARACTERS) {
      const tree = meridianTree(c.id, GAME_DATA);
      expect(new Set(tree.map((n) => n.id)).size).toBe(36);
      expect(tree.reduce((s, n) => s + n.cost, 0)).toBeLessThanOrEqual(
        GAME_DATA.masteryRules.maxLevel,
      );
    }
  });

  it("mở lần lượt được hết mọi huyệt; Nê Hoàn Cung cần cả hai kỳ kinh", () => {
    for (const c of CHARACTERS) {
      const tree = meridianTree(c.id, GAME_DATA);
      const opened: string[] = [];
      const next = () => tree.find((n) => meridianBlocker(n, opened, 99) === null);
      for (let n = next(); n; n = next()) opened.push(n.id);
      expect(opened).toHaveLength(tree.length);
      expect(tree.find((n) => n.id === "ne-hoan-cung")?.requires).toHaveLength(2);
    }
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
