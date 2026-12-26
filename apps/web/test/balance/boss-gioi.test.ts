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
        .flatMap((seed) => {
          const p = profileEntering("the-tu", zoneId, seed);
          // Bot qua mỗi giới sau chừng 7 trận; đo ở giữa quãng đó, không phải khi đã cày dư.
          for (let k = 0; k < 5; k++) p.grind(zoneId);
          return [seed, `${seed}2`, `${seed}3`].map((s) =>
            p.attempt(zoneId, "thuong", "thuong", s),
          );
        })
        .filter((r) => r.result.status === "victory");
      expect(won.length).toBeGreaterThanOrEqual(3);
      // Cùng một hồ sơ, đổi hạt giống trận là thời gian hạ boss lệch tới 5 lần (bot mải né). Xét trung
      // vị của 9 trận với mức chặt hơn, thay vì để một trận xui quyết định.
      const secs = won.map((r) => r.bossSec).sort((x, y) => x - y);
      expect(secs[0]).toBeGreaterThan(8);
      expect(secs[Math.floor(secs.length / 2)]).toBeLessThan(300);
    },
    60_000,
  );
});
