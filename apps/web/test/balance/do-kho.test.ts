import { GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { climb, profileEntering } from "./progression.ts";

const LATER = GAME_DATA.zones.slice(1);
const named = (ids: readonly string[]) =>
  LATER.filter((z) => ids.includes(z.id)).map((z) => [z.name, z.id]);

describe("bậc độ khó", () => {
  it("Hỗn Độn quá sức người vừa vào giới", () => {
    const wins = LATER.filter(
      (z) =>
        profileEntering("kiem-tu", z.id, "a").attempt(z.id, "hon-don").result.status === "victory",
    );
    expect(wins.map((z) => z.name)).toEqual([]);
  }, 60_000);

  // Vài giới trải từ đầu tới cuối game, mỗi giới hai lối đánh khác hẳn nhau.
  it.each(named(["van-doc-trach", "co-chien-truong", "loi-vuc", "thien-kiep-dai"]))(
    "%s: leo hết bốn bậc được bằng đồ cày ở chính giới đó",
    (_, zoneId) => {
      for (const id of ["kiem-tu", "the-tu"]) {
        const tries = climb(profileEntering(id, zoneId, "a"), zoneId, 10);
        expect(tries, id).toHaveLength(4);
        expect(Math.max(...tries), id).toBeLessThanOrEqual(10);
      }
    },
    90_000,
  );
});
