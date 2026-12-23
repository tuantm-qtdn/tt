import { ELEMENTS, GAME_DATA, GEAR_STAT_INFO } from "@tt/shared";
import { ITEM_ARTS } from "./item-manifest.ts";

/**
 * Một lưới icon cùng cỡ: `pnpm bake:sprites` lấy `apps/web/art/<dir>/<khóa>.png` theo thứ tự
 * `keys` và ghép thành `public/sprites/<file>`.
 */
export interface IconSheet {
  readonly file: string;
  readonly dir: string;
  /** Cạnh một ô, pixel. */
  readonly cell: number;
  readonly columns: number;
  readonly keys: readonly string[];
}

export const ITEM_SHEET: IconSheet = {
  file: "items.png",
  dir: "tu-ve/vat-pham",
  cell: 32,
  columns: 16,
  keys: ITEM_ARTS.map((a) => a.key),
};

/**
 * Khóa là mã thần thông trong dữ liệu, nên thêm thần thông mà thiếu hình thì bake báo lỗi.
 */
export const SKILL_SHEET: IconSheet = {
  file: "skills.png",
  dir: "tu-ve/than-thong",
  cell: 32,
  columns: 8,
  keys: [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].map((s) => s.id),
};

/** Bí tịch theo mã công pháp: dáng theo loại, màu và ấn theo hệ. */
export const TECHNIQUE_SHEET: IconSheet = {
  file: "techniques.png",
  dir: "tu-ve/cong-phap",
  cell: 32,
  columns: 5,
  keys: GAME_DATA.techniques.map((t) => t.id),
};

/** Tài nguyên dùng mã tiền tệ của server; ngũ hành là `he-<mã>`, chỉ số là `stat-<mã>`. */
export const SMALL_SHEET: IconSheet = {
  file: "small.png",
  dir: "tu-ve/icon-nho",
  cell: 16,
  columns: 8,
  keys: [
    "linh-thach",
    "tu-vi",
    "ngo-dao",
    "tinh-thiet",
    "dao-qua",
    ...ELEMENTS.map((e) => `he-${e.id}`),
    ...Object.keys(GEAR_STAT_INFO).map((s) => `stat-${s}`),
  ],
};

export const ICON_SHEETS: readonly IconSheet[] = [
  ITEM_SHEET,
  SKILL_SHEET,
  TECHNIQUE_SHEET,
  SMALL_SHEET,
];

/** Vị trí (pixel gốc) của ô thứ i. */
export const cellAt = (sheet: IconSheet, i: number): { x: number; y: number } => ({
  x: (i % sheet.columns) * sheet.cell,
  y: Math.floor(i / sheet.columns) * sheet.cell,
});

export const sheetRows = (sheet: IconSheet): number => Math.ceil(sheet.keys.length / sheet.columns);
