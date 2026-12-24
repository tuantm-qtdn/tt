import { GAME_DATA, QUALITIES } from "@tt/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SHORTCUTS } from "../src/app/menu.ts";
import { TABS } from "../src/app/tabs.ts";
import { QualityBadge } from "../src/components/ui/QualityBadge.tsx";
import { ITEM_SHEET } from "../src/game/icon-sheets.ts";

describe("QualityBadge", () => {
  it("hiện đủ 7 phẩm chất với màu lấy từ shared", () => {
    for (const q of QUALITIES) {
      const html = renderToStaticMarkup(<QualityBadge quality={q.id} />);
      expect(html).toContain(q.name);
      expect(html.toLowerCase()).toContain(q.color.toLowerCase());
    }
  });
});

describe("hình trong khung giao diện", () => {
  it("tab và lối tắt đều có hình trong lưới vật phẩm", () => {
    for (const key of [
      ...TABS.flatMap((t) => t.item ?? []),
      ...SHORTCUTS.map((s) => s.icon),
      ...GAME_DATA.daoSeeds.map((s) => s.icon),
    ])
      expect(ITEM_SHEET.keys).toContain(key);
  });
});

describe("thanh điều hướng", () => {
  it("có bốn màn chính quanh nút Vào trận", () => {
    expect(TABS.map((t) => t.label)).toEqual([
      "Động phủ",
      "Tu sĩ",
      "Vào trận",
      "Hành trang",
      "Công pháp",
    ]);
  });
});
