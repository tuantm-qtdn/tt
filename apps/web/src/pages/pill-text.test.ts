import { describe, expect, it } from "vitest";
import { pillEffectText, recipeOf } from "./pill-text.ts";

describe("mô tả đan", () => {
  it("buff đan nhân theo phẩm", () => {
    expect(pillEffectText(recipeOf("phong-hanh-dan")!, "pham")).toBe("2 trận kế tiếp: Tốc +8%");
    expect(pillEffectText(recipeOf("phong-hanh-dan")!, "linh")).toBe("2 trận kế tiếp: Tốc +10,4%");
    expect(pillEffectText(recipeOf("truc-co-dan")!, "pham")).toMatch(/đột phá/);
  });
});
