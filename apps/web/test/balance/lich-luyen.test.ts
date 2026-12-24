import { GAME_DATA, MAIN_ZONES } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { Profile, profileEntering, runsToClear } from "./progression.ts";

/*
 * Cân bằng ở Lịch luyện, đo bằng bot chơi trọn trận trên World thật. Mục tiêu: vào giới mới thường
 * thua lần đầu, mạnh lên nhờ đồ rơi ở đó rồi mới phá đảo. Ngưỡng để rộng nên chỉ bắt lệch lớn.
 */
const FIRST = GAME_DATA.zones[0]!.id;
const LATER = GAME_DATA.zones.slice(1);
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
      expect(runsToClear(profileEntering("kiem-tu", zoneId, "a"), zoneId, 20)).toBeLessThanOrEqual(
        20,
      );
    },
    60_000,
  );

  it.each(NAMED)(
    "%s: đã cày vài trận thì boss không chết ngay cũng không lê thê",
    (_, zoneId) => {
      const p = profileEntering("the-tu", zoneId, "a");
      for (let k = 0; k < 10; k++) p.grind(zoneId);
      const won = ["1", "2", "3"]
        .map((seed) => p.attempt(zoneId, "thuong", "thuong", seed))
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

describe("không kẹt ở một giới", () => {
  it.each(["van-doc-trach", "huyet-hai"])(
    "%s: nhiều hồ sơ khác nhau, trung vị qua trong 6 trận",
    (zoneId) => {
      const runs = ["a", "b", "c", "d", "e"]
        .map((seed) => runsToClear(profileEntering("hoa-phap-tu", zoneId, seed), zoneId, 25))
        .sort((x, y) => x - y);
      expect(runs[2]).toBeLessThanOrEqual(6);
      expect(runs[4]).toBeLessThanOrEqual(25);
    },
    90_000,
  );
});

describe("số trận cày", () => {
  it("cảnh giới sau luôn cày lâu hơn cảnh giới trước, Đại Thừa lên Độ Kiếp ít nhất 85 trận", () => {
    const entering = MAIN_ZONES.map((z) => profileEntering("kiem-tu", z.id, "a").runs);
    const spent = entering.slice(1).map((runs, i) => runs - (entering[i] ?? 0));
    // Luyện Khí có 9 tầng nên không so với Trúc Cơ.
    for (let i = 2; i < spent.length; i++)
      expect(spent[i], MAIN_ZONES[i]?.name).toBeGreaterThan(spent[i - 1] ?? 0);
    expect(spent.at(-1)).toBeGreaterThanOrEqual(85);
  });
});
