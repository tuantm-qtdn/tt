import {
  ASPECTS,
  ELEMENTS,
  FURNACES,
  GAME_DATA,
  GEAR_STAT_INFO,
  HERBS,
  RECIPES,
  OUTFITS,
  PET_EGG,
  PETS,
} from "@tt/shared";
import { ITEM_ARTS } from "./item-manifest.ts";
import { characterSprite } from "./sprite-manifest.ts";

/**
 * Một lưới icon cùng cỡ: `pnpm bake:sprites` lấy `apps/web/art/<dir>/<khóa>.png` theo thứ tự
 * `keys` và ghép thành `public/sprites/<file>`.
 */
export interface IconSheet {
  readonly file: string;
  /** Bỏ trống thì khóa là khóa trong SPRITES (hình đã ghép nhiều lớp). */
  readonly dir?: string;
  /** Cạnh một ô, pixel. */
  readonly cell: number;
  readonly columns: number;
  readonly keys: readonly string[];
}

export const ITEM_SHEET: IconSheet = {
  file: "items.webp",
  dir: "tu-ve/vat-pham",
  cell: 32,
  columns: 16,
  keys: ITEM_ARTS.map((a) => a.key),
};

/**
 * Khóa là mã thần thông trong dữ liệu, nên thêm thần thông mà thiếu hình thì bake báo lỗi.
 */
export const SKILL_SHEET: IconSheet = {
  file: "skills.webp",
  dir: "tu-ve/than-thong",
  cell: 32,
  columns: 8,
  keys: [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].map((s) => s.id),
};

/** Hình tu sĩ cho giao diện: phần thân trên của hình trong trận. */
export const CHARACTER_SHEET: IconSheet = {
  file: "characters.webp",
  cell: 32,
  columns: 5,
  keys: GAME_DATA.characters.map((c) => characterSprite(c.id)),
};

/** Boss của từng giới, theo thứ tự giới; khóa là mã yêu thú. Ô 34 vì boss có viền 1 pixel. */
export const BOSS_SHEET: IconSheet = {
  file: "bosses.webp",
  cell: 34,
  columns: 9,
  keys: GAME_DATA.zones.map((z) => z.boss.id),
};

/** Bí tịch theo mã công pháp: dáng theo loại, màu và ấn theo hệ. */
export const TECHNIQUE_SHEET: IconSheet = {
  file: "techniques.webp",
  dir: "tu-ve/cong-phap",
  cell: 32,
  columns: 5,
  keys: GAME_DATA.techniques.map((t) => t.id),
};

/** Túi dược: hình chung khi thảo dược rơi trong trận, lúc chưa biết là cây gì. */
export const HERB_BAG = "tui-duoc";
/** Thảo dược, đan (mã đan trùng mã đan phương) và đan lô (mã lô). */
export const ALCHEMY_SHEET: IconSheet = {
  file: "alchemy.webp",
  dir: "tu-ve/luyen-dan",
  cell: 32,
  columns: 9,
  keys: [
    ...HERBS.map((h) => h.id),
    ...RECIPES.map((r) => r.id),
    ...FURNACES.map((f) => f.id),
    HERB_BAG,
  ],
};

/** Linh sủng (giống hình trong trận) và trứng; khóa là khóa trong SPRITES. */
export const PET_SHEET: IconSheet = {
  file: "pets.webp",
  cell: 34,
  columns: 7,
  keys: [...PETS.map((p) => p.sprite), PET_EGG],
};

/** Tài nguyên dùng mã tiền tệ của server; ngũ hành là `he-<mã>`, chỉ số là `stat-<mã>`. */
export const SMALL_SHEET: IconSheet = {
  file: "small.webp",
  dir: "tu-ve/icon-nho",
  cell: 16,
  columns: 8,
  keys: [
    "linh-thach",
    "tu-vi",
    "ngo-dao",
    "tinh-thiet",
    "dao-qua",
    "thap-an",
    ...ELEMENTS.map((e) => `he-${e.id}`),
    ...ASPECTS.map((e) => `he-${e.id}`),
    ...Object.keys(GEAR_STAT_INFO).map((s) => `stat-${s}`),
  ],
};

/** Pháp y và vũ khí truyền thuyết, theo mã trong OUTFITS. */
export const OUTFIT_SHEET: IconSheet = {
  file: "outfits.webp",
  dir: "tu-ve/ngoai-trang/icon",
  cell: 32,
  columns: 5,
  keys: OUTFITS.flatMap((o) => [o.robe.id, o.weapon.id]),
};

export const ICON_SHEETS: readonly IconSheet[] = [
  ITEM_SHEET,
  SKILL_SHEET,
  CHARACTER_SHEET,
  BOSS_SHEET,
  TECHNIQUE_SHEET,
  ALCHEMY_SHEET,
  PET_SHEET,
  SMALL_SHEET,
  OUTFIT_SHEET,
];

/** Vị trí (pixel gốc) của ô thứ i. */
export const cellAt = (sheet: IconSheet, i: number): { x: number; y: number } => ({
  x: (i % sheet.columns) * sheet.cell,
  y: Math.floor(i / sheet.columns) * sheet.cell,
});

export const sheetRows = (sheet: IconSheet): number => Math.ceil(sheet.keys.length / sheet.columns);
