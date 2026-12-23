export interface Tab {
  path: string;
  label: string;
  /** Hình trong lưới vật phẩm; bỏ trống thì hiện tu sĩ đang chọn. */
  item?: string;
  /** Nút nổi ở giữa thanh. */
  main?: boolean;
}

/** Thanh dưới: bốn màn chính quanh nút Vào trận. Màn phụ mở từ lưới lối tắt (menu.ts). */
export const TABS: readonly Tab[] = [
  { path: "/", label: "Động phủ", item: "linh-lung-thap" },
  { path: "/tu-si", label: "Tu sĩ" },
  { path: "/vao-tran", label: "Vào trận", item: "xich-tieu-kiem", main: true },
  { path: "/hanh-trang", label: "Hành trang", item: "dan-binh" },
  { path: "/cong-phap", label: "Công pháp", item: "cong-phap-lam" },
];
