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

describe("lên một độ khó ngang lên một giới", () => {
  // Cùng một người chơi, mạnh dần: đếm số trận thắng ở hai nơi. Đầu, giữa và cuối thang.
  // Giới cuối thắng thưa, một hồ sơ hay ra 0 trận chỉ vì xui đồ, nên gộp ba hồ sơ.
  it.each([
    [2, ["ngang"]],
    [6, ["ngang"]],
    [11, ["ngang", "a", "b"]],
  ] as const)(
    "giới thứ %i (đếm từ 0) ở Tâm ma ngang giới kế ở Lịch luyện",
    (at, seeds) => {
      const [here, next] = [ZONE_LADDER[at]!.id, ZONE_LADDER[at + 1]!.id];
      let [harder, further, tries] = [0, 0, 0];
      for (const seed of seeds)
        for (const id of ["kiem-tu", "the-tu"]) {
          const p = profileEntering(id, here, seed);
          for (let k = 0; k < 8; k++) {
            p.grind(here);
            p.grind(here);
            tries++;
            if (p.attempt(here, "tam-ma", "thuong", `n${k}`).result.status === "victory") harder++;
            if (p.attempt(next, "thuong", "thuong", `n${k}`).result.status === "victory") further++;
          }
        }
      expect(harder).toBeGreaterThan(0);
      expect(further).toBeGreaterThan(0);
      expect(Math.abs(harder - further)).toBeLessThanOrEqual(tries * 0.5);
    },
    // Mỗi hồ sơ 32 trận bot nối nhau. Giới cuối gộp ba hồ sơ: máy CI nhanh mất 150 giây, máy chậm 285 giây.
    480_000,
  );
});
