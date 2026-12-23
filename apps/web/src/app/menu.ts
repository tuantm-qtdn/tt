export interface Shortcut {
  to: string;
  name: string;
  /** Mã hình trong lưới vật phẩm (item-manifest.ts). */
  icon: string;
}

/** Lưới lối tắt ở Động phủ. Thêm màn phụ mới thì thêm một dòng ở đây. */
export const SHORTCUTS: readonly Shortcut[] = [
  { to: "/them/luyen-dan", name: "Luyện đan", icon: "tu-kim-lo" },
  { to: "/them/linh-mach", name: "Linh mạch", icon: "linh-thach-trung" },
  { to: "/them/ky-luc", name: "Kỷ lục", icon: "ngu-hanh-ky" },
  { to: "/them/nhat-ky", name: "Nhật ký", icon: "ngoc-gian" },
  { to: "/them/cai-dat", name: "Cài đặt", icon: "ho-tam-kinh" },
];
