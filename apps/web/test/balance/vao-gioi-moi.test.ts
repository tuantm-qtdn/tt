import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { profileEntering, runsToClear } from "./progression.ts";

/*
 * Cân bằng lúc vừa mở giới mới. Tách khỏi lich-luyen.test.ts để vitest chạy các file song song: mỗi file
 * chỉ dùng được một nhân.
 */
const LATER = ZONE_LADDER.slice(1);
const NAMED = LATER.map((z) => [z.name, z.id] as const);

describe("vừa mở giới mới", () => {
  // 28 hồ sơ cày từ đầu, mỗi lần nhặt món của bộ lại dò cách mặc: khoảng 86 giây trên CI.
  it("lần đầu vào thì phần lớn là thua", () => {
    const wins = LATER.flatMap((z) =>
      ["kiem-tu", "hoa-phap-tu"].filter(
        (id) => profileEntering(id, z.id, "a").attempt(z.id, "thuong").result.status === "victory",
      ),
    );
    expect(wins.length).toBeLessThanOrEqual(LATER.length * 2 * 0.45);
  }, 200_000);

  it.each(NAMED)(
    "%s: thua rồi mạnh lên thì phá đảo được, không cần cày lại giới cũ",
    (_, zoneId) => {
      // Một hồ sơ xui đồ có thể lâu hơn nhiều, nên chỉ cần một trong ba qua được trong 40 trận: đồ
      // rơi cấp ngẫu nhiên nên các giới cuối phải cày lâu, bot cần tới 27 tới 36 trận.
      const cleared = ["c", "a", "b"].some(
        (seed) => runsToClear(profileEntering("kiem-tu", zoneId, seed), zoneId, 40) <= 40,
      );
      expect(cleared).toBe(true);
    },
    // Quy Khư Thâm Uyên cày lâu nhất: 42 tới 79 giây trên CI, tùy máy nhanh hay chậm.
    200_000,
  );
});
