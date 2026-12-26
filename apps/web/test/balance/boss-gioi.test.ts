import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { profileEntering } from "./progression.ts";

/*
 * Cân bằng trận boss ở từng giới sau vài trận cày. Tách khỏi lich-luyen.test.ts để vitest chạy các file song song: mỗi file
 * chỉ dùng được một nhân.
 */
const NAMED = ZONE_LADDER.slice(1).map((z) => [z.name, z.id] as const);

describe("boss của từng giới", () => {
  it.each(NAMED)(
    "%s: đã cày vài trận thì boss không chết ngay cũng không lê thê",
    (_, zoneId) => {
      // Ba hồ sơ khác nhau thay vì một, để một bộ công pháp hiếm hoi không quyết định kết quả.
      const won = ["a", "b", "c"]
        .map((seed) => {
          const p = profileEntering("the-tu", zoneId, seed);
          // Bot qua mỗi giới sau chừng 7 trận; đo ở giữa quãng đó, không phải khi đã cày dư.
          for (let k = 0; k < 5; k++) p.grind(zoneId);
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
