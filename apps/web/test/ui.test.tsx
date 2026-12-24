import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GAME_DATA, QUALITIES } from "@tt/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SHORTCUTS } from "../src/app/menu.ts";
import { TABS } from "../src/app/tabs.ts";
import { QualityBadge } from "../src/components/ui/QualityBadge.tsx";
import { Shine, starCount } from "../src/components/ui/Shine.tsx";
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

describe("Shine", () => {
  it("chỉ từ Địa phẩm mới lấp lánh, bậc càng cao càng nhiều sao", () => {
    const html = QUALITIES.map((q) => renderToStaticMarkup(<Shine quality={q.id} seed="a" />));
    expect(html.map((h) => h !== "")).toEqual([false, false, false, true, true, true, true]);
    expect(html.map((h) => h.split("shine-star").length - 1)).toEqual(
      QUALITIES.map((q) => (q.tier < 4 ? 0 : starCount(q.tier))),
    );
    expect([4, 5, 6, 7].map(starCount)).toEqual([0, 2, 3, 4]);
  });
});

describe("ô chọn", () => {
  it("không dùng <select> của máy vì bảng chọn của iOS, Android lạc với giao diện game", () => {
    const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" });
    const native = files.filter(
      (f) => f.endsWith(".tsx") && /<select[\s>]*\n/.test(readFileSync(join(src, f), "utf8")),
    );
    expect(native).toEqual([]);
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
