import { GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Profile, profileEntering } from "./progression.ts";

/*
 * Cân bằng ở Lịch luyện, đo bằng bot chơi trọn trận trên World thật. Ngưỡng để rộng: test này bắt
 * lỗi lớn (giới không thắng nổi, boss chết trong vài giây), không bắt từng phần trăm.
 */
const FIRST = GAME_DATA.zones[0]!.id;
const LATER = GAME_DATA.zones.slice(1);

describe("người mới ở giới đầu", () => {
  it("tay trắng thì chưa thắng, nhưng sống qua mấy phút đầu", () => {
    const r = new Profile("kiem-tu", "moi").attempt(FIRST, "thuong").result;
    expect(r.status).toBe("dead");
    expect(r.survivedSec).toBeGreaterThan(240);
  });

  it.each(["kiem-tu", "the-tu"])(
    "%s thắng lần đầu sau 2 tới 10 trận",
    (id) => {
      const p = new Profile(id, "moi");
      let runs = 1;
      while (p.play(FIRST).result.status !== "victory" && runs <= 10) runs++;
      expect(runs).toBeGreaterThanOrEqual(2);
      expect(runs).toBeLessThanOrEqual(10);
    },
    60_000,
  );
});

describe("vừa đủ cảnh giới vào giới mới", () => {
  it.each(LATER.map((z) => [z.name, z.id]))(
    "%s: thắng được, boss không chết ngay cũng không lê thê",
    (_, zoneId) => {
      for (const id of ["kiem-tu", "the-tu"]) {
        const r = profileEntering(id, zoneId, "a").attempt(zoneId, "thuong");
        expect(r.result.status, id).toBe("victory");
        expect(r.bossSec, id).toBeGreaterThan(8);
        expect(r.bossSec, id).toBeLessThan(420);
      }
    },
    60_000,
  );

  it("người chơi vụng vẫn thắng phần lớn các giới", () => {
    const wins = LATER.filter(
      (z) =>
        profileEntering("kiem-tu", z.id, "a").attempt(z.id, "thuong", "kem").result.status ===
        "victory",
    );
    expect(wins.length).toBeGreaterThanOrEqual(LATER.length * 0.6);
  }, 60_000);
});
