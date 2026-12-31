import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DIFFICULTIES, GAME_DATA, QUALITIES } from "@tt/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../src/app/menu.ts";
import { hallZoom } from "../src/pages/DongPhuPage.tsx";
import { TABS } from "../src/app/tabs.ts";
import { around } from "../src/components/ui/Arrow.tsx";
import { gridRows, squareRow } from "../src/components/ui/PagedGrid.tsx";
import { QualityBadge } from "../src/components/ui/QualityBadge.tsx";
import { Shine, starCount } from "../src/components/ui/Shine.tsx";
import { levelLock } from "../src/pages/DoKhoPicker.tsx";
import { homeScene } from "../src/game/sprite-manifest.ts";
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
  it("mỗi tu sĩ có một nền động phủ riêng", () => {
    const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sprites");
    const scenes = GAME_DATA.characters.map((c) =>
      readFileSync(join(dir, `${homeScene(c.id)}.webp`)).toString("base64"),
    );
    expect(new Set(scenes).size).toBe(GAME_DATA.characters.length);
  });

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

describe("cảnh Động phủ", () => {
  it("phóng ảnh nền kín chiều cao còn trống, theo nửa bước", () => {
    for (let height = 340; height <= 660; height += 7) {
      const zoom = hallZoom(height);
      expect(zoom * 112).toBeGreaterThanOrEqual(height);
      expect(Number.isInteger(zoom * 2)).toBe(true);
    }
  });

  it("mỗi cột lối tắt không quá 6 nút", () => {
    for (const g of SHORTCUT_GROUPS)
      expect(SHORTCUTS.filter((s) => s.group === g.id).length).toBeLessThanOrEqual(6);
  });
});

describe("màn không cuộn", () => {
  it("lưới lật trang chỉ xếp số hàng vừa chỗ trống", () => {
    for (let height = 60; height <= 700; height += 7) {
      const { rows, high } = gridRows(height, 56);
      expect(rows).toBeGreaterThanOrEqual(1);
      expect(high).toBeGreaterThanOrEqual(56);
      expect(rows * high + (rows - 1) * 6).toBeLessThanOrEqual(height);
    }
  });

  it("hết chỗ vẫn giữ một hàng đủ cao để bấm", () => {
    expect(gridRows(0, 56)).toEqual({ rows: 1, high: 56 });
  });

  it("ô vuông tính theo bề ngang thật, hàng cuối không bị cắt", () => {
    for (const width of [336, 366, 388, 406])
      for (let height = 80; height <= 420; height += 7) {
        const side = Math.max(66, squareRow(width, 5));
        const { rows } = gridRows(height, side);
        if (rows > 1) expect(rows * side + (rows - 1) * 6).toBeLessThanOrEqual(height);
      }
  });

  it("nút ‹ › vòng lại ở hai đầu danh sách", () => {
    expect(around(["a", "b", "c"], "c", 1)).toBe("a");
    expect(around(["a", "b", "c"], "a", -1)).toBe("c");
  });

  it("bậc khó còn khóa thì nói rõ phải phá đảo bậc nào", () => {
    const zone = GAME_DATA.zones[0]?.id ?? "";
    const [first] = DIFFICULTIES;
    if (!first) throw new Error("chưa có bậc khó");
    expect(levelLock("thuong", zone, [])).toBeNull();
    expect(levelLock(first.mode, zone, [])).toBe("Phá đảo Lịch luyện ở giới này để mở");
  });
});
