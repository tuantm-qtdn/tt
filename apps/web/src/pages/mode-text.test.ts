import { dailyChallenge, modeRules } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { rulesText } from "./mode-text.ts";

describe("mô tả chế độ", () => {
  it("Lịch luyện không có dòng nào, Tâm ma gấp đôi", () => {
    expect(rulesText(modeRules("thuong"))).toEqual([]);
    expect(rulesText(modeRules("tam-ma"))).toEqual([
      "Máu yêu thú ×2",
      "Sát thương yêu thú ×2",
      "Thưởng ×2",
    ]);
    expect(rulesText(modeRules("vo-tan"))).toEqual(["Không giới hạn thời gian"]);
    expect(
      rulesText(
        modeRules("tu-tao", { hpMult: 0.5, speedMult: 1, densityMult: 2, durationSec: 300 }),
      ),
    ).toEqual(["Máu yêu thú ×0,5", "Mật độ ×2", "5 phút", "Không thưởng"]);
    expect(rulesText(dailyChallenge("2026-12-24", ["thanh-van-son"], ["kiem-tu"]).rules)).toContain(
      "Thưởng ×1,5",
    );
  });
});
