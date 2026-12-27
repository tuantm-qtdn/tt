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
  it.each(NAMED)(
    "%s: thua rồi mạnh lên thì phá đảo được, không cần cày lại giới cũ",
    (_, zoneId) => {
      // Đồ rơi cấp ngẫu nhiên nên ở các giới cuối một hồ sơ xui đồ có thể cày rất lâu: đo 16 hồ sơ ở
      // Phần Thiên Cổ Trận thì chừng một phần ba qua được trong 40 trận. Chỉ cần một trong sáu qua.
      const cleared = ["c", "a", "b", "d", "e", "f"].some(
        (seed) => runsToClear(profileEntering("kiem-tu", zoneId, seed), zoneId, 40) <= 40,
      );
      expect(cleared).toBe(true);
    },
    // Quy Khư Thâm Uyên cày lâu nhất: 42 tới 79 giây trên CI, tùy máy nhanh hay chậm.
    200_000,
  );
});
