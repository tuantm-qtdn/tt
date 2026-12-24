import { claimableTiers, petsWaiting } from "@tt/shared";
import type { Player } from "../api/game.tsx";

export interface Shortcut {
  to: string;
  name: string;
  /** Mã hình trong lưới vật phẩm (item-manifest.ts). */
  icon: string;
  /** Số việc đang chờ, hiện ở góc ô; 0 thì ẩn. */
  badge?: (player: Player) => number;
}

/** Lưới lối tắt ở Động phủ. Thêm màn phụ mới thì thêm một dòng ở đây. */
export const SHORTCUTS: readonly Shortcut[] = [
  { to: "/them/luyen-dan", name: "Luyện đan", icon: "tu-kim-lo" },
  {
    to: "/them/linh-sung",
    name: "Linh sủng",
    icon: "trung-linh-thu",
    badge: (p) => petsWaiting(p),
  },
  { to: "/them/linh-mach", name: "Linh mạch", icon: "linh-thach-trung" },
  { to: "/them/bao-cac", name: "Bảo Các", icon: "ruong-trang-bi" },
  { to: "/them/dao-chung", name: "Đạo chủng", icon: "am-duong-boi" },
  {
    to: "/them/thanh-tuu",
    name: "Thành tựu",
    icon: "kim-chung",
    badge: (p) => claimableTiers(p.achievements),
  },
  { to: "/them/ky-luc", name: "Kỷ lục", icon: "ngu-hanh-ky" },
  { to: "/them/xep-hang", name: "Xếp hạng", icon: "tu-kim-quan" },
  { to: "/them/nhat-ky", name: "Nhật ký", icon: "ngoc-gian" },
  { to: "/huong-dan", name: "Hướng dẫn", icon: "dan-phuong" },
  { to: "/them/cai-dat", name: "Cài đặt", icon: "ho-tam-kinh" },
];
