import { describe, expect, it } from "vitest";
import { pillEffectText, recipeOf } from "./pill-text.ts";

const r = (id: string) => {
  const x = recipeOf(id);
  if (!x) throw new Error(id);
  return x;
};

describe("mô tả đan", () => {
  it("buff đan nhân theo phẩm", () => {
    expect(pillEffectText(r("phong-hanh-dan"), "pham")).toBe("2 trận kế tiếp: Tốc +8%");
    expect(pillEffectText(r("phong-hanh-dan"), "linh")).toBe("2 trận kế tiếp: Tốc +10,4%");
    expect(pillEffectText(r("phong-hanh-dan"), "pham", 1.5)).toBe("2 trận kế tiếp: Tốc +12%");
    expect(pillEffectText(r("truc-co-dan"), "pham")).toMatch(/độ kiếp/);
    expect(pillEffectText(r("truc-co-dan"), "huyen")).toMatch(/\+10%/);
    expect(pillEffectText(r("tu-khi-dan"), "linh")).toMatch(/3,9%/);
    expect(pillEffectText(r("ti-loi-dan"), "linh")).toBe("Tỉ lệ độ kiếp +12%");
  });
});
