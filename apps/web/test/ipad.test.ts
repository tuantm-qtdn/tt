import { describe, expect, it } from "vitest";
import { gridCols } from "../src/components/ui/PagedGrid.tsx";
import { coverZoom } from "../src/components/ui/Screen.tsx";
import { fitPixels } from "../src/game/fit.ts";

describe("cỡ iPad", () => {
  it("điện thoại vẫn phóng theo bề ngang như trước", () => {
    expect(fitPixels(393, 852)).toEqual({ zoom: 1, width: 393, height: 852 });
    expect(fitPixels(360, 640)).toEqual({ zoom: 1, width: 360, height: 640 });
  });

  it.each([
    [744, 1133],
    [820, 1180],
    [1024, 1366],
  ])("iPad %i×%i xoay dọc hay ngang đều thấy vùng trận như nhau", (w, h) => {
    const doc = fitPixels(w, h);
    const ngang = fitPixels(h, w);
    expect(ngang).toEqual({ zoom: doc.zoom, width: doc.height, height: doc.width });
    expect(Math.min(doc.width, doc.height)).toBeGreaterThanOrEqual(360);
  });

  it("lưới thêm cột khi khung rộng, không bớt dưới số cột của điện thoại", () => {
    expect(gridCols(369, 92, 5)).toBe(5);
    expect(gridCols(796, 92, 5)).toBe(8);
  });

  it("cảnh phủ kín cả hai chiều của khung", () => {
    const z = coverZoom(800, 640, 4);
    expect(160 * z).toBeGreaterThanOrEqual(800);
    expect(112 * z).toBeGreaterThanOrEqual(640);
  });
});
