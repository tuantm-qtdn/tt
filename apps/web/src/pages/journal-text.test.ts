import { describe, expect, it } from "vitest";
import { journalLine } from "./journal-text.ts";

const e = (type: string, payload: unknown) => ({ id: 1, type, createdAt: "", payload });

describe("Nhật ký", () => {
  it("đột phá, kỷ lục, đồ hiếm", () => {
    expect(journalLine(e("cultivation.breakthrough", { realmAfter: 9 }))?.text).toBe(
      "Đột phá thành công, lên Trúc Cơ Sơ kỳ!",
    );
    expect(
      journalLine(
        e("record.new", {
          zoneId: "thanh-van-son",
          mode: "thuong",
          characterId: "kiem-tu",
          firstClear: true,
        }),
      )?.text,
    ).toBe("Lần đầu phá đảo Thanh Vân Sơn (Lịch luyện) bằng Kiếm tu!");
    expect(
      journalLine(
        e("record.new", {
          zoneId: "thanh-van-son",
          mode: "vo-tan",
          characterId: "kiem-tu",
          firstClear: false,
          timeSec: 1500,
          previousSec: 1200,
        }),
      )?.text,
    ).toContain("sống lâu nhất 25:00 (trước 20:00)");
    const run = journalLine(
      e("run.finished", {
        status: "victory",
        rewards: { cultivationExp: 650, spiritStones: 1200 },
        items: [
          { templateId: "kiem-1", quality: "thien" },
          { templateId: "kiem-1", quality: "pham" },
        ],
        daoTam: [{ name: "Nhập môn" }],
        levelsGained: 0,
      }),
    );
    expect(run?.text).toBe("Thắng trận: tu vi +650, linh thạch +1.200.");
    expect(run?.detail).toMatch(/^Đồ hiếm: .+ \(Thiên phẩm\) · Đạo tâm: Nhập môn$/);
  });

  it("loại lạ hoặc dữ liệu thiếu không làm vỡ", () => {
    expect(journalLine(e("khong-biet", {}))).toBeNull();
    expect(journalLine(e("run.finished", null))?.text).toBe(
      "Kết thúc trận: tu vi +0, linh thạch +0.",
    );
  });
});
