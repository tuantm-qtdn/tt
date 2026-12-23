export interface Tab {
  path: string;
  label: string;
  icon: "home" | "bag" | "book" | "person" | "more";
}

/** Thanh dưới 5 tab (tài liệu thiết kế, mục 2.7). */
export const TABS: readonly Tab[] = [
  { path: "/", label: "Động phủ", icon: "home" },
  { path: "/hanh-trang", label: "Hành trang", icon: "bag" },
  { path: "/cong-phap", label: "Công pháp", icon: "book" },
  { path: "/tu-si", label: "Tu sĩ", icon: "person" },
  { path: "/them", label: "Thêm", icon: "more" },
];
