import {
  type AspectId,
  ASPECTS,
  type ElementId,
  ELEMENT_COUNTERS,
  ELEMENTS,
  PETS,
  QUALITIES,
  type QualityId,
} from "@tt/shared";
import {
  ALCHEMY_SHEET,
  CHARACTER_SHEET,
  type IconSheet,
  ICON_SHEETS,
  ITEM_SHEET,
  OUTFIT_SHEET,
  PET_SHEET,
  SKILL_SHEET,
  SMALL_SHEET,
  TECHNIQUE_SHEET,
} from "../../src/game/icon-sheets.ts";
import { characterSprite } from "../../src/game/sprite-manifest.ts";
import { type AtlasFrame, atlas } from "./hinh.ts";

/** Một mục tra cứu: một con quái, một món đồ, một quyển công pháp... */
export interface The {
  readonly id: string;
  readonly ten: string;
  /** Hình ở đầu thẻ, cũng dùng trong kết quả tìm kiếm. */
  readonly hinh: string;
  /** Một dòng ngắn dưới tên trong kết quả tìm kiếm. */
  readonly phu: string;
  /** Nhãn nhỏ cạnh tên. */
  readonly nhan?: string;
  readonly html: string;
  /** Giá trị của từng bộ lọc. */
  readonly loc: Readonly<Record<string, string | readonly string[]>>;
  /** Dòng tác dụng của công pháp theo từng phẩm, trang tự đổi khi chọn phẩm. */
  readonly pham?: readonly (readonly string[])[];
}

export interface Loc {
  readonly id: string;
  readonly ten: string;
  readonly lua: readonly { readonly v: string; readonly t: string }[];
}

/** Ô chọn làm đổi số ngay trên thẻ. */
export type DieuKhien = "do-kho" | "do" | "pham";

export interface Muc {
  readonly id: string;
  readonly nhom: string;
  readonly ten: string;
  readonly mota: string;
  readonly hinh: string;
  /** Đứng trước danh sách. */
  readonly dau?: string;
  readonly the?: readonly The[];
  readonly loc?: readonly Loc[];
  readonly dieuKhien?: DieuKhien;
  /** `hang` là hàng bấm mở; `luoi` là lưới thẻ; `lon` là thẻ rộng cả hàng. */
  readonly kieu?: "hang" | "luoi" | "lon";
  readonly cuoi?: string;
}

const KY_TU: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};
export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => KY_TU[c] ?? c);
export const so = (v: number, le = 2): string =>
  v.toLocaleString("vi-VN", { maximumFractionDigits: le });
export const pct = (v: number): string => `${so(v * 100, 1)}%`;
export const phut = (sec: number): string => {
  const s = Math.round(sec % 60);
  return `${Math.floor(sec / 60)}:${String(s).padStart(2, "0")}`;
};

/** Số nhỏ trong thuộc tính style. */
const bien = (o: Record<string, number>) =>
  Object.entries(o)
    .map(([k, v]) => `--${k}:${v}`)
    .join(";");

const lopLuoi = (s: IconSheet) => s.file.replace(".webp", "");
/** CSS của các lưới icon, sinh từ khai báo trong game. */
export const cssLuoi = (): string =>
  ICON_SHEETS.map(
    (s) =>
      `.o-${lopLuoi(s)}{--c:${s.cell};--cot:${s.columns};background-image:url(hinh/${s.file})}`,
  ).join("\n");

export function oHinh(sheet: IconSheet, key: string, z = 1): string {
  const i = sheet.keys.indexOf(key);
  if (i < 0) throw new RangeError(`không có hình "${key}" trong ${sheet.file}`);
  return `<i class="o o-${lopLuoi(sheet)}" style="${bien({ x: i % sheet.columns, y: Math.floor(i / sheet.columns), z })}"></i>`;
}
export const hinhDo = (id: string, z = 1) => oHinh(ITEM_SHEET, id, z);
export const hinhChieu = (id: string, z = 1) => oHinh(SKILL_SHEET, id, z);
export const hinhQuyen = (id: string, z = 1) => oHinh(TECHNIQUE_SHEET, id, z);
export const hinhDan = (id: string, z = 1) => oHinh(ALCHEMY_SHEET, id, z);
export const hinhTuSi = (id: string, z = 1) => oHinh(CHARACTER_SHEET, characterSprite(id), z);
export const hinhNgoaiTrang = (id: string, z = 1) => oHinh(OUTFIT_SHEET, id, z);
export const hinhNho = (id: string, z = 1) => oHinh(SMALL_SHEET, id, z);
export const hinhSung = (id: string, z = 1) =>
  oHinh(PET_SHEET, PETS.find((p) => p.id === id)?.sprite ?? id, z);
/** Icon nhỏ có thể thiếu: loại không có hình thì bỏ trống. */
export const hinhNhoNeuCo = (id: string, z = 1) =>
  SMALL_SHEET.keys.includes(id) ? hinhNho(id, z) : "";

/** Hình lấy từ atlas trong trận: yêu thú, linh đàn, cây cối. */
export function hinhTran(key: string, z = 2): string {
  const f: AtlasFrame | undefined = atlas()[key];
  if (!f) throw new RangeError(`atlas không có "${key}"`);
  return `<i class="q" style="${bien({ x: f.x, y: f.y, w: f.w, h: f.h, z })}"></i>`;
}

/** Dải động tác đứng thở của tu sĩ, theo tên file trong sprites. */
export const hinhBuBe = (file: string, z = 2, them = "") =>
  `<i class="b${them}" style="background-image:url(hinh/${file}.webp);${bien({ z })}"></i>`;

export type He = ElementId | AspectId;
export const MOI_HE: readonly { id: string; name: string; color: string }[] = [
  ...ELEMENTS,
  ...ASPECTS,
];
export const tenHe = (id: string): string => MOI_HE.find((e) => e.id === id)?.name ?? id;
export const nhanHe = (id: string): string =>
  `<span class="he" style="color:${MOI_HE.find((e) => e.id === id)?.color ?? "inherit"}">${hinhNho(`he-${id}`)}${esc(tenHe(id))}</span>`;
export const locHe = (co: readonly string[]): Loc => ({
  id: "he",
  ten: "Hệ",
  lua: MOI_HE.filter((e) => co.includes(e.id)).map((e) => ({ v: e.id, t: e.name })),
});
/** Hệ khắc được hệ này; null là không hệ nào khắc được. */
export function heKhac(id: string): string | null {
  if (id === "quang") return "am";
  if (id === "am") return "quang";
  return Object.entries(ELEMENT_COUNTERS).find(([, thua]) => thua === id)?.[0] ?? null;
}

export const pham = (id: QualityId) => {
  const q = QUALITIES.find((x) => x.id === id);
  if (!q) throw new RangeError(`không có phẩm "${id}"`);
  return q;
};

export const lien = (muc: string, id: string, chu: string, hinh = ""): string =>
  `<a class="lien" href="#${muc}-${id}">${hinh}<span>${esc(chu)}</span></a>`;
export const nhan = (chu: string, mau = ""): string =>
  `<span class="nhan"${mau ? ` style="color:${mau}"` : ""}>${esc(chu)}</span>`;

/** Bảng số liệu: tự cuộn ngang trong khung khi màn hẹp. */
export const bang = (dau: readonly string[], hang: readonly (readonly string[])[]): string =>
  `<div class="bang"><table><thead><tr>${dau.map((d) => `<th scope="col">${d}</th>`).join("")}</tr></thead><tbody>${hang
    .map(
      (h) =>
        `<tr>${h.map((o, i) => (i === 0 ? `<th scope="row">${o}</th>` : `<td>${o}</td>`)).join("")}</tr>`,
    )
    .join("")}</tbody></table></div>`;

/** Cặp tên và giá trị. */
export const chiSo = (cap: readonly (readonly [string, string])[]): string =>
  `<dl class="cs">${cap.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
export const danhSach = (dong: readonly string[]): string =>
  dong.length ? `<ul class="ds">${dong.map((d) => `<li>${d}</li>`).join("")}</ul>` : "";
export const khoi = (ten: string, html: string): string =>
  html ? `<div class="khoi"><h4>${esc(ten)}</h4>${html}</div>` : "";
export const phan = (ten: string, html: string): string =>
  `<section class="phan"><h3>${esc(ten)}</h3>${html}</section>`;
export const hangHinh = (o: readonly string[]): string => `<div class="hh">${o.join("")}</div>`;
