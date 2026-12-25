import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Profile, profileEntering, runsToClear } from "./progression.ts";

/*
 * Cân bằng ở Lịch luyện, đo bằng bot chơi trọn trận trên World thật. Mục tiêu: vào giới mới thường
 * thua lần đầu, mạnh lên nhờ đồ rơi ở đó rồi mới phá đảo. Ngưỡng để rộng nên chỉ bắt lệch lớn.
 */
const FIRST = ZONE_LADDER[0]!.id;

describe("người mới ở giới đầu", () => {
  it("tay trắng thì chưa thắng, nhưng sống qua mấy phút đầu", () => {
    const r = new Profile("kiem-tu", "moi").attempt(FIRST, "thuong").result;
    expect(r.status).toBe("dead");
    expect(r.survivedSec).toBeGreaterThan(240);
  });

  it.each(["kiem-tu", "the-tu"])(
    "%s thắng lần đầu sau 2 tới 12 trận",
    (id) => {
      const runs = runsToClear(new Profile(id, "moi"), FIRST, 12);
      expect(runs).toBeGreaterThanOrEqual(2);
      expect(runs).toBeLessThanOrEqual(12);
    },
    60_000,
  );
});

describe("không kẹt ở giới đầu tiên sau tân thủ", () => {
  it("Vạn Độc Trạch: năm hồ sơ khác nhau, trung vị qua trong 12 trận", () => {
    const runs = ["a", "b", "c", "d", "e"]
      .map((seed) =>
        runsToClear(profileEntering("hoa-phap-tu", "van-doc-trach", seed), "van-doc-trach", 30),
      )
      .sort((x, y) => x - y);
    expect(runs[2]).toBeLessThanOrEqual(12);
    expect(runs[4]).toBeLessThanOrEqual(30);
  }, 90_000);
});

describe("độ dài hành trình", () => {
  const profiles = ZONE_LADDER.map((z) => profileEntering("kiem-tu", z.id, "a"));

  it("giữa hai giới liền nhau cần 3 tới 130 trận thắng", () => {
    for (let i = 1; i < profiles.length; i++) {
      const wins = (profiles[i]?.runs ?? 0) - (profiles[i - 1]?.runs ?? 0);
      expect(wins, ZONE_LADDER[i]?.name).toBeGreaterThanOrEqual(3);
      expect(wins, ZONE_LADDER[i]?.name).toBeLessThanOrEqual(130);
    }
  });

  // Chưa tính các trận thua ở giới mới, nên thấp hơn cả hành trình (khoảng 280 giờ nếu chỉ chơi Lịch luyện).
  it("riêng thời gian lên cảnh giới để mở đủ 18 giới là 200 tới 300 giờ", () => {
    const hours = (profiles.at(-1)?.playedSec ?? 0) / 3600;
    expect(hours).toBeGreaterThanOrEqual(200);
    expect(hours).toBeLessThanOrEqual(300);
  });
});
