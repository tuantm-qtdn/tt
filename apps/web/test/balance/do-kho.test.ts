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
    expect(wins.length).toBeLessThanOrEqual(2);
  }, 60_000);

  // Vài giới trải từ đầu tới cuối game. Mỗi lần thua cày thêm ba trận.
  it.each(named(["van-doc-trach", "co-chien-truong", "loi-vuc", "thien-kiep-dai"]))(
    "%s: leo hết bốn bậc được bằng đồ cày ở chính giới đó",
    (_, zoneId) => {
      // Một hồ sơ xui đồ có thể kẹt lâu, nên chỉ cần một trong ba leo hết bốn bậc.
      // Thứ tự không đổi kết quả; "c" leo hết được ở Thiên Kiếp Đài nên thử trước cho kịp giờ.
      const climbed = ["c", "a", "b"].some((seed) => {
        const tries = climb(profileEntering("kiem-tu", zoneId, seed), zoneId, 30);
        return tries.length === 4 && Math.max(...tries) <= 30;
      });
      expect(climbed).toBe(true);
    },
    // Máy CI chậm mất gần 180 giây cho Thiên Kiếp Đài, nên để dư.
    300_000,
  );
});
