import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Profile, profileEntering, runsToClear } from "./progression.ts";

/*
 * Cân bằng ở Lịch luyện, đo bằng bot chơi trọn trận trên World thật. Mục tiêu: vào giới mới thường
 * thua lần đầu, mạnh lên nhờ đồ rơi ở đó rồi mới phá đảo. Ngưỡng để rộng nên chỉ bắt lệch lớn.
 */
const FIRST = ZONE_LADDER[0]!.id;
const LATER = ZONE_LADDER.slice(1);
const NAMED = LATER.map((z) => [z.name, z.id] as const);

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

describe("vừa đủ cảnh giới vào giới mới", () => {
  it("lần đầu vào thì phần lớn là thua", () => {
    const wins = LATER.flatMap((z) =>
      ["kiem-tu", "hoa-phap-tu"].filter(
        (id) => profileEntering(id, z.id, "a").attempt(z.id, "thuong").result.status === "victory",
      ),
    );
    expect(wins.length).toBeLessThanOrEqual(LATER.length * 2 * 0.45);
  }, 90_000);

  it.each(NAMED)(
    "%s: thua rồi mạnh lên thì phá đảo được, không cần cày lại giới cũ",
    (_, zoneId) => {
      // Một hồ sơ xui đồ có thể lâu hơn nhiều, nên chỉ cần một trong ba qua được trong 20 trận.
      const cleared = ["a", "b", "c"].some(
        (seed) => runsToClear(profileEntering("kiem-tu", zoneId, seed), zoneId, 20) <= 20,
      );
      expect(cleared).toBe(true);
    },
    60_000,
  );

  it.each(NAMED)(
    "%s: đã cày vài trận thì boss không chết ngay cũng không lê thê",
    (_, zoneId) => {
      // Ba hồ sơ khác nhau thay vì một, để một bộ công pháp hiếm hoi không quyết định kết quả.
      const won = ["a", "b", "c"]
        .map((seed) => {
          const p = profileEntering("the-tu", zoneId, seed);
          for (let k = 0; k < 10; k++) p.grind(zoneId);
          return p.attempt(zoneId, "thuong", "thuong", seed);
        })
        .filter((r) => r.result.status === "victory");
      expect(won.length).toBeGreaterThanOrEqual(1);
      for (const r of won) {
        expect(r.bossSec).toBeGreaterThan(8);
        expect(r.bossSec).toBeLessThan(420);
      }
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

  it("giữa hai giới liền nhau cần 3 tới 60 trận thắng", () => {
    for (let i = 1; i < profiles.length; i++) {
      const wins = (profiles[i]?.runs ?? 0) - (profiles[i - 1]?.runs ?? 0);
      expect(wins, ZONE_LADDER[i]?.name).toBeGreaterThanOrEqual(3);
      expect(wins, ZONE_LADDER[i]?.name).toBeLessThanOrEqual(60);
    }
  });

  // Chưa tính các trận thua ở giới mới, nên thấp hơn mốc 120 tới 150 giờ của cả hành trình.
  it("riêng thời gian lên cảnh giới để mở đủ 15 giới là 75 tới 150 giờ", () => {
    const hours = (profiles.at(-1)?.playedSec ?? 0) / 3600;
    expect(hours).toBeGreaterThanOrEqual(75);
    expect(hours).toBeLessThanOrEqual(150);
  });
});
