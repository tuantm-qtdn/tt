/** Hiệu ứng một nút Tháp đồ mỗi cấp. Chỉ có tác dụng trong Thông Thiên Tháp. */
export type TowerNodeKind =
  | "might"
  | "bossDamage"
  | "cooldown"
  | "bossCut"
  | "maxHp"
  | "rest"
  | "guard"
  | "revive"
  | "startPicks"
  | "rerolls"
  | "seals"
  | "skipChance"
  | "skipFloors";

export interface TowerNode {
  readonly id: string;
  readonly name: string;
  readonly requires: readonly string[];
  readonly maxLevel: number;
  /** Giá cấp L+1 = round(base × growth^L) Tháp ấn. */
  readonly cost: { readonly base: number; readonly growth: number };
  readonly effect: { readonly kind: TowerNodeKind; readonly perLevel: number };
}

const n = (
  id: string,
  name: string,
  requires: string[],
  maxLevel: number,
  base: number,
  growth: number,
  kind: TowerNodeKind,
  perLevel: number,
): TowerNode => ({
  // Tiền tố để dùng chung bảng lưu với Linh mạch mà không lẫn.
  id: `thap-${id}`,
  name,
  requires: requires.map((r) => `thap-${r}`),
  maxLevel,
  cost: { base, growth },
  effect: { kind, perLevel },
});

/**
 * Tháp đồ: cây nâng cấp riêng của Thông Thiên Tháp, mua bằng Tháp ấn rơi trong tháp, dùng chung cho
 * mọi tu sĩ. Một gốc, ba nhánh: Sát (công), Thể (thủ), Vận (cơ duyên và nhảy tầng).
 */
export const TOWER_NODES: readonly TowerNode[] = [
  n("goc", "Thông Thiên Ấn", [], 5, 5, 1.4, "might", 3),
  n("sat-khi", "Sát Khí", ["goc"], 10, 10, 1.35, "might", 4),
  n("tran-boss", "Trấn Yêu Vương", ["sat-khi"], 10, 15, 1.35, "bossDamage", 6),
  n("van-chuyen", "Vận Chuyển Chu Thiên", ["sat-khi"], 5, 25, 1.6, "cooldown", 2),
  n("do-long", "Đồ Long Ấn", ["tran-boss"], 5, 60, 1.7, "bossCut", 4),
  n("ho-the", "Hộ Thể", ["goc"], 10, 10, 1.35, "maxHp", 4),
  n("dieu-tuc", "Điều Tức", ["ho-the"], 5, 15, 1.6, "rest", 2),
  n("kim-than", "Kim Cương Thân", ["ho-the"], 5, 25, 1.6, "guard", 3),
  n("niet-ban", "Niết Bàn", ["dieu-tuc", "kim-than"], 1, 250, 1, "revive", 50),
  n("tich-an", "Tích Ấn", ["goc"], 5, 12, 1.6, "seals", 10),
  n("khai-cuc", "Khai Cục", ["tich-an"], 3, 30, 2.2, "startPicks", 1),
  n("hoan-menh", "Hoán Mệnh", ["khai-cuc"], 3, 40, 2, "rerolls", 1),
  n("phi-thang", "Phi Thăng Môn", ["tich-an"], 5, 20, 1.6, "skipChance", 5),
  n("dang-van", "Đằng Vân", ["phi-thang"], 3, 60, 2, "skipFloors", 1),
];
