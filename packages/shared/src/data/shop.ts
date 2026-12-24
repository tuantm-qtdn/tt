/** Rương bán ở Bảo Các, trả bằng linh thạch kiếm trong trận. */
export const CHEST_IDS = ["duoc", "bi-tich", "trang-bi", "linh-thu"] as const;
export type ChestId = (typeof CHEST_IDS)[number];

export interface Chest {
  readonly id: ChestId;
  readonly name: string;
  readonly desc: string;
  /** Giá một rương, nhân cấp giới của kho rương. */
  readonly pricePerTier: number;
  /** Số thứ ra từ một rương; phẩm mỗi thứ rút riêng. */
  readonly rolls: number;
}

/**
 * Một trận thắng Lịch luyện cho khoảng 940 linh thạch × cấp giới và 4 đến 6 món đồ, nên dồn hết vào
 * rương trang bị chỉ thêm chừng một món mỗi trận, đổi lại Linh mạch lên chậm đi.
 */
export const CHESTS: readonly Chest[] = [
  {
    id: "duoc",
    name: "Rương dược",
    desc: "Thảo dược để luyện đan, đôi khi kèm một đan phương chưa biết.",
    pricePerTier: 300,
    rolls: 3,
  },
  {
    id: "bi-tich",
    name: "Rương bí tịch",
    desc: "Một bí tịch công pháp bất kỳ.",
    pricePerTier: 600,
    rolls: 1,
  },
  {
    id: "trang-bi",
    name: "Rương trang bị",
    desc: "Trang bị ngẫu nhiên cho một trong 10 ô.",
    pricePerTier: 800,
    rolls: 1,
  },
  {
    id: "linh-thu",
    name: "Rương linh thú",
    desc: "Một trứng linh thú, ấp ở màn Linh sủng.",
    pricePerTier: 800,
    rolls: 1,
  },
];

/** Số rương mở được trong một lần bấm. */
export const CHEST_TIMES = [1, 10] as const;
