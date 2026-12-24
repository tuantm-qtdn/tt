import { GameState } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { nextRun } from "./last-run.ts";

const { player } = GameState.parse({
  player: {
    name: "Vân Tiêu",
    spiritRoot: { elements: ["kim"], rerollsLeft: 0 },
    pillToxicity: 0,
    version: 1,
    currencies: { "linh-thach": 0, "ngo-dao": 0, "tinh-thiet": 0 },
    characters: [
      { id: "kiem-tu", unlocked: true, realmLevel: 40, cultivationExp: 0, masteryExp: 0 },
      { id: "hoa-phap-tu", unlocked: true, realmLevel: 0, cultivationExp: 0, masteryExp: 0 },
    ],
    zones: ["thanh-van-son", "van-doc-trach"].map((zoneId) => ({
      zoneId,
      mode: "thuong",
      cleared: true,
      bestTimeSec: 900,
      bestKills: 1,
    })),
    activeRun: null,
    buffs: [],
    stacks: [],
  },
});
if (!player) throw new Error("thiếu nhân vật");

describe("đánh tiếp trận trước", () => {
  it("giữ giới, độ khó, tùy chỉnh; theo tu sĩ đang chọn", () => {
    expect(nextRun(player, "kiem-tu", null)).toBeNull();
    expect(nextRun(player, "kiem-tu", { zoneId: "van-doc-trach", mode: "tam-ma" })).toEqual({
      zoneId: "van-doc-trach",
      mode: "tam-ma",
      characterId: "kiem-tu",
    });
    const custom = { hpMult: 2, speedMult: 1, densityMult: 1, durationSec: 300 };
    expect(
      nextRun(player, "kiem-tu", { zoneId: "thanh-van-son", mode: "tu-tao", custom }),
    ).toMatchObject({ mode: "tu-tao", custom });
  });

  it("không vào được thì null: tu sĩ thấp cảnh giới, độ khó chưa mở, giới đã bỏ", () => {
    expect(nextRun(player, "hoa-phap-tu", { zoneId: "van-doc-trach", mode: "thuong" })).toBeNull();
    expect(nextRun(player, "kiem-tu", { zoneId: "van-doc-trach", mode: "hon-don" })).toBeNull();
    expect(nextRun(player, "kiem-tu", { zoneId: "khong-co", mode: "thuong" })).toBeNull();
  });

  it("Leo tháp thì leo trọng kế tiếp, không theo cảnh giới", () => {
    expect(nextRun(player, "hoa-phap-tu", { zoneId: "loi-vuc", mode: "leo-thap" })).toMatchObject({
      zoneId: "thanh-van-son",
      mode: "leo-thap",
    });
  });
});
