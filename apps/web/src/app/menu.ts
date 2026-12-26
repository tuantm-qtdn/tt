import {
  claimableTiers,
  daoSeedsToPick,
  GAME_DATA,
  gatePillsToCraft,
  metaToBuy,
  petsWaiting,
} from "@tt/shared";
import type { Player } from "../api/game.tsx";

export interface Shortcut {
  to: string;
  name: string;
  /** Mã hình trong lưới vật phẩm (item-manifest.ts). */
  icon: string;
  /** Cột trái hay cột phải của cảnh Động phủ. */
  group: "tu-luyen" | "thong-tin";
  /** Số việc đang chờ, hiện ở góc ô; 0 thì ẩn. */
  badge?: (player: Player) => number;
}

export const SHORTCUT_GROUPS = [
  { id: "tu-luyen", name: "Tu luyện" },
  { id: "thong-tin", name: "Thông tin" },
] as const;

/** Lối tắt ở Động phủ. Thêm màn phụ mới thì thêm một dòng ở đây; mỗi cột vừa 6 nút. */
export const SHORTCUTS: readonly Shortcut[] = [
  {
    to: "/them/luyen-dan",
    name: "Luyện đan",
    icon: "tu-kim-lo",
    group: "tu-luyen",
    badge: (p) => gatePillsToCraft(p, GAME_DATA),
  },
  {
    to: "/them/linh-sung",
    name: "Linh sủng",
    icon: "trung-linh-thu",
    group: "tu-luyen",
    badge: (p) => petsWaiting(p),
  },
  {
    to: "/them/linh-mach",
    name: "Linh mạch",
    icon: "linh-thach-trung",
    group: "tu-luyen",
    badge: (p) => metaToBuy(p, GAME_DATA),
  },
  {
    to: "/them/dao-chung",
    name: "Đạo chủng",
    icon: "am-duong-boi",
    group: "tu-luyen",
    badge: (p) => daoSeedsToPick(p, GAME_DATA),
  },
  { to: "/them/bao-cac", name: "Bảo Các", icon: "ruong-trang-bi", group: "tu-luyen" },
  {
    to: "/them/thanh-tuu",
    name: "Thành tựu",
    icon: "kim-chung",
    group: "thong-tin",
    badge: (p) => claimableTiers(p.achievements),
  },
  { to: "/them/xep-hang", name: "Xếp hạng", icon: "cup-vang", group: "thong-tin" },
  { to: "/them/ky-luc", name: "Kỷ lục", icon: "ngu-hanh-ky", group: "thong-tin" },
  { to: "/them/nhat-ky", name: "Nhật ký", icon: "ngoc-gian", group: "thong-tin" },
  {
    to: "/huong-dan",
    name: "Hướng dẫn",
    icon: "dan-phuong",
    group: "thong-tin",
    // Người chưa đánh trận nào thì nhắc xem hướng dẫn.
    badge: (p) => (p.zones.length === 0 && !p.activeRun ? 1 : 0),
  },
  { to: "/them/cai-dat", name: "Cài đặt", icon: "banh-rang", group: "thong-tin" },
];
