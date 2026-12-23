import { QUALITIES } from "@tt/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TABS } from "../src/app/tabs.ts";
import { QualityBadge } from "../src/components/ui/QualityBadge.tsx";

describe("QualityBadge", () => {
  it("hiện đủ 7 phẩm chất với màu lấy từ shared", () => {
    for (const q of QUALITIES) {
      const html = renderToStaticMarkup(<QualityBadge quality={q.id} />);
      expect(html).toContain(q.name);
      expect(html.toLowerCase()).toContain(q.color.toLowerCase());
    }
  });
});

describe("thanh điều hướng", () => {
  it("có đúng 5 tab theo mục 2.7", () => {
    expect(TABS.map((t) => t.label)).toEqual([
      "Động phủ",
      "Hành trang",
      "Công pháp",
      "Tu sĩ",
      "Thêm",
    ]);
  });
});
