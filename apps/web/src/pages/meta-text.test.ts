import { GAME_DATA } from "@tt/shared";
import { describe, expect, it } from "vitest";
import { metaEffectText, metaGlyph, metaIcon } from "./meta-text.ts";
import { masteryView } from "./TuSiPage.tsx";

describe("chữ Linh mạch và thông thạo", () => {
  it("mô tả hiệu ứng theo cấp", () => {
    expect(metaEffectText({ kind: "rerolls", perLevel: 1 }, 2)).toBe("+2 lượt làm mới mỗi trận");
    expect(metaEffectText({ kind: "revive", hpPctPerLevel: 15 }, 3)).toBe(
      "Hồi sinh một lần với 45% sinh lực",
    );
    expect(metaEffectText({ kind: "stat", stat: "hp", perLevel: 10 }, 0)).toBe("");
    expect(metaEffectText({ kind: "stat", stat: "hp", perLevel: 10 }, 3)).toContain("+30");
  });

  it("nút nào cũng có chữ và hình", () => {
    for (const n of GAME_DATA.metaNodes) {
      expect(metaEffectText(n.effect, 1), n.id).not.toMatch(/^$|undefined|NaN|\+-/);
      expect(metaIcon(n) || metaGlyph(n), n.id).not.toBe("");
      expect(metaIcon(n), n.id).not.toContain("undefined");
    }
  });

  it("thông thạo: cấp, tiến độ, điểm", () => {
    expect(masteryView("kiem-tu", 0, [])).toMatchObject({ level: 0, progress: 0, points: 0 });
    const v = masteryView("kiem-tu", 300, ["dan-dien"]);
    expect(v.level).toBe(1);
    expect(v.points).toBe(0);
    expect(masteryView("kiem-tu", 1e12, []).nextSec).toBeNull();
    expect(GAME_DATA.masteryRules.maxLevel).toBe(100);
  });
});
