import { describe, expect, it } from "vitest";
import { fmtDuration, zoneBest } from "./KyLucPage.tsx";

describe("Kỷ lục", () => {
  it("định dạng thời gian", () => {
    expect(fmtDuration(0)).toBe("0:00");
    expect(fmtDuration(75)).toBe("1:15");
    expect(fmtDuration(3725)).toBe("1:02:05");
  });

  it("theo giới: thắng thì hiện giờ hạ boss, chưa thắng thì trụ được bao lâu, Vô tận giữ số diệt", () => {
    const row = {
      zoneId: "thanh-van-son",
      mode: "thuong",
      cleared: true,
      bestTimeSec: 927,
      bestKills: 4620,
      longestSec: 934,
      bestFloor: null,
    };
    expect(zoneBest(row)).toEqual([["Hạ boss", "0:27"]]);
    expect(zoneBest({ ...row, bestTimeSec: null, longestSec: 625 })).toEqual([
      ["Trụ được", "10:25"],
    ]);
    expect(zoneBest({ ...row, mode: "vo-tan", bestTimeSec: 1200 })).toEqual([
      ["Lâu nhất", "20:00"],
      ["Diệt", (4620).toLocaleString("vi-VN")],
    ]);
    expect(zoneBest({ ...row, mode: "leo-thap", bestTimeSec: null, bestFloor: 3 })).toEqual([]);
  });
});
