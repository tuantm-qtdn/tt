import { dailyChallenge, modeRules } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { modeName, rulesText } from "./mode-text.ts";

describe("mô tả chế độ", () => {
  it("Lịch luyện không có dòng nào, Tâm ma có đủ hệ số", () => {
    expect(rulesText(modeRules("thuong"))).toEqual([]);
    expect(rulesText(modeRules("tam-ma"))).toEqual([
      "Máu yêu thú ×1,5",
      "Sát thương yêu thú ×1,3",
      "Tốc độ yêu thú ×1,05",
      "Mật độ ×1,2",
      "Thưởng ×1,5",
      "Tu vi ×1,6",
      "Cơ duyên khi rơi đồ +5",
      "Đồ rơi cao hơn 1 cấp",
    ]);
    expect(rulesText(modeRules("hon-don"))).toEqual(
      expect.arrayContaining(["Mỗi đợt thêm 2 tinh anh", "Boss ra đòn nhanh hơn 43%"]),
    );
    expect(modeName("hon-don")).toBe("Hỗn Độn");
    expect(modeName("vo-tan")).toBe("Vô tận");
    expect(rulesText(modeRules("vo-tan"))).toEqual(["Không giới hạn thời gian"]);
    expect(
      rulesText(
        modeRules("tu-tao", { hpMult: 0.5, speedMult: 1, densityMult: 2, durationSec: 300 }),
      ),
    ).toEqual(["Máu yêu thú ×0,5", "Mật độ ×2", "5 phút", "Không thưởng"]);
    expect(
      rulesText(dailyChallenge("2026-12-24", ["kiem-tu"], () => ["thanh-van-son"]).rules),
    ).toContain("Thưởng ×1,5");
  });
});
