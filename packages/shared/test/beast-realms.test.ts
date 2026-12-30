import { describe, expect, it } from "vitest";
import { beastRealm, beastRealmAt, DIFFICULTIES, REALMS, ZONE_LADDER } from "../src/index.ts";

const MODES = ["thuong", ...DIFFICULTIES.map((d) => d.mode)];

describe("cảnh giới yêu tộc", () => {
  it("tăng dần theo giới và độ khó; giới A ở độ khó X+1 bằng giới kế ở X", () => {
    ZONE_LADDER.forEach((z, i) => {
      const next = ZONE_LADDER[i + 1];
      MODES.slice(1).forEach((m, k) => {
        const [lo, hi] = [beastRealm(z.id, MODES[k]!, "boss"), beastRealm(z.id, m, "boss")];
        expect(hi.level).toBeGreaterThan(lo.level);
        if (next) expect(beastRealm(next.id, MODES[k]!, "boss")).toEqual(hi);
      });
    });
  });

  it("giới 18 khó nhất là Độ Kiếp tầng 9, giới 20 vượt lên Yêu Tiên; yêu thú thường dưới tinh anh, tinh anh dưới boss", () => {
    expect(beastRealm(ZONE_LADDER.at(-1)!.id, "hon-don", "boss").equal).toBe("trên Độ Kiếp");
    expect(beastRealm("hon-don-hai", "hon-don", "boss")).toEqual({
      level: REALMS.length - 1,
      name: "Yêu Tổ cửu giai",
      equal: "Độ Kiếp tầng 9",
    });
    const [n, e, b] = (["normal", "elite", "boss"] as const).map(
      (k) => beastRealm(ZONE_LADDER[0]!.id, "thuong", k).level,
    );
    expect(n).toBeGreaterThanOrEqual(0);
    expect(e).toBeGreaterThan(n!);
    expect(b).toBeGreaterThan(e!);
  });

  it("quá Độ Kiếp thì sang Yêu Tiên; chế độ không có độ khó như Lịch luyện", () => {
    expect(beastRealmAt(REALMS.length)).toMatchObject({
      name: "Yêu Tiên nhất giai",
      equal: "trên Độ Kiếp",
    });
    const z = ZONE_LADDER[4]!.id;
    expect(beastRealm(z, "vo-tan", "boss")).toEqual(beastRealm(z, "thuong", "boss"));
  });
});
