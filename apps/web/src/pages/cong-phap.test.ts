import { describe, expect, it } from "vitest";
import { effectLines } from "./CongPhapPage.tsx";

describe("Công pháp", () => {
  it("hiện hiệu ứng đã tính tầng, phẩm và cùng hệ", () => {
    const t = { techniqueId: "hau-tho-quyet", quality: "pham" as const, layer: 1 };
    expect(effectLines(t, ["kim"])).toEqual(["Tu vi sau trận +5%", "Sinh lực +20"]);
    expect(effectLines(t, ["tho"])).toEqual(["Tu vi sau trận +6%", "Sinh lực +24"]);
  });
  it("Thiên phẩm công kích mở thần thông riêng", () => {
    const lines = effectLines({ techniqueId: "tran-son-an-phap", quality: "thien", layer: 1 }, []);
    expect(lines.some((l) => l.includes("Hậu Thổ Trấn Sơn"))).toBe(true);
  });
});
