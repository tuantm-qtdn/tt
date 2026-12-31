import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { profileEntering } from "./progression.ts";

const SEEDS = ["a", "b", "c"];

/** Trọng cuối chỉ thắng chừng một phần ba (Lịch luyện còn thấp hơn) nên ba hồ sơ dễ cùng xui. */
const MORE_SEEDS = [...SEEDS, "d", "e", "f", "g", "h"];

/** Một hồ sơ cày thêm `grinds` trận ở giới cùng cấp rồi leo: có phá được trọng không. */
function clears(zone: number, grinds: number, seed: string): boolean {
  const id = ZONE_LADDER[zone]?.id ?? "";
  const p = profileEntering("kiem-tu", id, seed);
  for (let k = 0; k < grinds; k++) p.grind(id);
  return p.attempt(id, "leo-thap", "thuong", seed).result.status === "victory";
}
const wins = (zone: number, grinds: number): number =>
  SEEDS.filter((s) => clears(zone, grinds, s)).length;

describe("cân bằng leo tháp", () => {
  it("người mới tinh chưa phá nổi trọng 1 mọi lượt, cày vài trận thì phá được", () => {
    expect(wins(0, 0)).toBeLessThan(SEEDS.length);
    expect(wins(0, 4)).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it.each([2, 6, 13, 17, 19])(
    "giới bậc %i trên thang 20 giới (đếm từ 0): cày thêm ở giới đó thì phá được trọng",
    (z) => {
      // Boss tháp mạnh theo boss giới, nên chỉ đòi có người phá được, không đòi đa số.
      expect(MORE_SEEDS.some((s) => clears(z, 20, s))).toBe(true);
    },
    60_000,
  );
});
