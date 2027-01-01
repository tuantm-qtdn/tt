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
      const fight = (seeds: readonly string[]) =>
        seeds.flatMap((seed) => {
          const p = profileEntering("the-tu", zoneId, seed);
          // Các giới cuối bot cần 27 tới 36 trận mới qua; đo ở giữa quãng đó, không phải khi đã cày dư.
          for (let k = 0; k < 15; k++) p.grind(zoneId);
          return [seed, `${seed}2`].map((s) => p.attempt(zoneId, "thuong", "thuong", s));
        });
      const wins = (runs: ReturnType<typeof fight>) =>
        runs.filter((r) => r.result.status === "victory");
      let runs = fight(["a", "b", "c"]);
      // Thắng dưới một phần ba có thể chỉ do ba hồ sơ xui: thêm năm hồ sơ rồi xét lại đúng mức đó.
      if (wins(runs).length * 3 < runs.length)
        runs = [...runs, ...fight(["d", "e", "f", "g", "h"])];
      const won = wins(runs);
      expect(won.length * 3).toBeGreaterThanOrEqual(runs.length);
      // Cùng một hồ sơ, đổi hạt giống trận là thời gian hạ boss lệch tới 5 lần (bot mải né). Xét trung
      // vị của 6 trận với mức chặt hơn, thay vì để một trận xui quyết định.
      const secs = won.map((r) => r.bossSec).sort((x, y) => x - y);
      expect(secs[0]).toBeGreaterThan(8);
      expect(secs[Math.floor(secs.length / 2)]).toBeLessThan(300);
    },
    240_000,
  );
});
