import { ZONE_LADDER } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { profileEntering } from "./progression.ts";

const SEEDS = ["a", "b", "c"];

/** Số lượt phá trọng của ba hồ sơ, sau khi cày thêm `grinds` trận ở giới cùng cấp. */
function wins(zone: number, grinds: number): number {
  const id = ZONE_LADDER[zone]?.id ?? "";
  return SEEDS.filter((s) => {
    const p = profileEntering("kiem-tu", id, s);
    for (let k = 0; k < grinds; k++) p.grind(id);
    return p.attempt(id, "leo-thap", "thuong", s).result.status === "victory";
  }).length;
}

describe("cân bằng leo tháp", () => {
  it("người mới tinh chưa phá nổi trọng 1 mọi lượt, cày vài trận thì phá được", () => {
    expect(wins(0, 0)).toBeLessThan(SEEDS.length);
    expect(wins(0, 4)).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it.each([2, 6, 13, 17, 19])(
    "giới bậc %i trên thang 20 giới (đếm từ 0): cày thêm ở giới đó thì phá được trọng",
    (z) => {
      // Boss tháp mạnh theo boss giới, nên chỉ đòi có người phá được, không đòi đa số.
      expect(wins(z, 20)).toBeGreaterThanOrEqual(1);
    },
    60_000,
  );
});
