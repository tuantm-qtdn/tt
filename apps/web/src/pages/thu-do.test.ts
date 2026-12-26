import { EMPTY_WARDROBE, lookOf, OUTFITS, outfitsOf } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { type Trying, tryOn } from "./thu-do.ts";

const look = (id: string, t: Trying) => lookOf(id, { ...EMPTY_WARDROBE, ...t });

describe("xem thử ngoại trang", () => {
  it("bấm pháp tướng nào cũng hiện, dù trước đó đang xem áo hay vũ khí của bộ khác", () => {
    for (const set of OUTFITS)
      for (const p of set.phantoms)
        for (const other of outfitsOf(set.characterId)) {
          let t = tryOn({}, "robe", other.robe.id);
          t = tryOn(t, "weapon", other.weapon.id);
          t = tryOn(t, "phantom", p.id);
          expect(look(set.characterId, t), p.id).toMatchObject({
            robe: set.id,
            weapon: set.id,
            phantom: p.id,
          });
        }
  });

  it("đang xem pháp tướng mà bấm áo bộ khác thì đổi áo, bấm đồ dùng chung thì giữ nguyên", () => {
    const [a, b] = outfitsOf("kiem-tu");
    if (!a || !b) throw new Error("thiếu bộ");
    const t = tryOn({}, "phantom", a.phantoms[0].id);
    expect(tryOn(t, "robe", a.robe.id)).toEqual(t);
    expect(tryOn(t, "wing", "hac-vu")).toEqual({ ...t, wing: "hac-vu" });
    const mixed = tryOn(t, "robe", b.robe.id);
    expect(mixed).toEqual({ robe: b.robe.id, weapon: a.weapon.id });
    expect(tryOn(t, "phantom", null)).toEqual({ ...t, phantom: null });
  });
});
