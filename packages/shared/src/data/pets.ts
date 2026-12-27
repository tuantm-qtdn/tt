import type { ElementId } from "./schema.ts";
import type { QualityId } from "./qualities.ts";

/** Bảy giá trị theo bậc phẩm Phàm tới Thần. */
export type ByQuality = readonly [number, number, number, number, number, number, number];

/** Tài riêng của linh sủng, chạy suốt trận. Chỉ số trong ngoặc tăng theo phẩm chất. */
export type PetTalent =
  /** Cứ [everySec] giây hút linh khí quanh người (bán kính runRules.drops.magnetRadius). */
  | { readonly kind: "magnet"; readonly everySec: ByQuality }
  /** Cứ `everySec` giây hồi [pct]% sinh lực tối đa cho tu sĩ. */
  | { readonly kind: "heal"; readonly everySec: number; readonly pct: ByQuality }
  /** Cứ `everySec` giây nổ một vòng quanh linh sủng, bằng [mult] lần một cú vồ. */
  | {
      readonly kind: "nova";
      readonly everySec: number;
      readonly radius: number;
      readonly mult: ByQuality;
    }
  /** Mỗi cú vồ có [chance]% làm choáng `sec` giây; boss không bị. */
  | { readonly kind: "stun"; readonly sec: number; readonly chance: ByQuality }
  /** Yêu thú cách tu sĩ trong `radius` đi chậm lại [pct]%; boss không bị. */
  | { readonly kind: "slow"; readonly radius: number; readonly pct: ByQuality }
  /** Thêm [growth]% linh khí trong trận và [stones]% linh thạch sau trận. */
  | { readonly kind: "fortune"; readonly growth: ByQuality; readonly stones: ByQuality }
  /** Cương khí đỡ trọn một đòn, tụ lại sau [everySec] giây. */
  | { readonly kind: "ward"; readonly everySec: ByQuality }
  /** Giảm [pct]% hồi chiêu của mọi thần thông. */
  | { readonly kind: "haste"; readonly pct: ByQuality }
  /** Cú vồ gây cháy thêm [pct]% sát thương của nó, chia đều trong `sec` giây. */
  | { readonly kind: "burn"; readonly sec: number; readonly pct: ByQuality }
  /** Thêm [pct]% sát thương lên tinh anh và boss. */
  | { readonly kind: "hunter"; readonly pct: ByQuality };

/** Cách kết khế ước khi chưa ấp ra. `egg` là chỉ có từ trứng. */
export type PetUnlock =
  | { readonly kind: "default" }
  | { readonly kind: "elites"; readonly count: number }
  | { readonly kind: "wins"; readonly count: number }
  | { readonly kind: "zoneCleared"; readonly zoneId: string }
  | { readonly kind: "egg" };

export interface Pet {
  /** Lưu trong spirit_pets và mã kho chồng: không đổi sau khi phát hành. */
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly element: ElementId;
  /** Hệ số công của một cú vồ ở cấp 1, Phàm phẩm. */
  readonly bite: number;
  /** Khóa hình trong SPRITES. */
  readonly sprite: string;
  readonly talent: PetTalent;
  readonly unlock: PetUnlock;
  /** Trọng số khi ấp trứng. */
  readonly eggWeight: number;
}

export const PETS: readonly Pet[] = [
  {
    id: "thanh-linh-ho",
    name: "Thanh Linh Hồ",
    desc: "Cáo xanh tinh nghịch, thích gom linh khí về cho chủ.",
    element: "moc",
    bite: 1,
    sprite: "pet-thanh-linh-ho",
    talent: { kind: "magnet", everySec: [40, 36, 32, 28, 25, 22, 19] },
    unlock: { kind: "default" },
    eggWeight: 20,
  },
  {
    id: "xich-viem-phuong",
    name: "Xích Viêm Phượng",
    desc: "Phượng con vỗ cánh là lửa bùng thành vòng.",
    element: "hoa",
    bite: 0.9,
    sprite: "pet-xich-viem-phuong",
    talent: { kind: "nova", everySec: 6, radius: 72, mult: [1.5, 1.7, 1.9, 2.1, 2.4, 2.7, 3] },
    unlock: { kind: "zoneCleared", zoneId: "hoa-diem-son" },
    eggWeight: 20,
  },
  {
    id: "huyen-thuy-xa",
    name: "Huyền Thủy Xà",
    desc: "Rắn nước hiền lành, nhả linh thủy chữa thương.",
    element: "thuy",
    bite: 0.9,
    sprite: "pet-huyen-thuy-xa",
    talent: { kind: "heal", everySec: 10, pct: [1, 1.2, 1.5, 1.8, 2.2, 2.6, 3] },
    unlock: { kind: "zoneCleared", zoneId: "han-bang-coc" },
    eggWeight: 20,
  },
  {
    id: "kim-loi-thu",
    name: "Kim Lôi Thú",
    desc: "Lông vàng dựng đứng như điện, vồ trúng là tê liệt.",
    element: "kim",
    bite: 1.1,
    sprite: "pet-kim-loi-thu",
    talent: { kind: "stun", sec: 0.8, chance: [8, 10, 12, 14, 17, 20, 24] },
    unlock: { kind: "elites", count: 100 },
    eggWeight: 20,
  },
  {
    id: "thach-giap-trung",
    name: "Thạch Giáp Trùng",
    desc: "Bọ giáp đá nặng nề, địa khí quanh nó ghì chân yêu thú.",
    element: "tho",
    bite: 1,
    sprite: "pet-thach-giap-trung",
    talent: { kind: "slow", radius: 90, pct: [8, 10, 12, 14, 17, 20, 24] },
    unlock: { kind: "wins", count: 15 },
    eggWeight: 20,
  },
  {
    id: "bach-trach",
    name: "Bạch Trạch",
    desc: "Thụy thú thông tỏ vạn vật, đi đâu tài lộc theo đó.",
    element: "kim",
    bite: 1.2,
    sprite: "pet-bach-trach",
    talent: {
      kind: "fortune",
      growth: [4, 5, 6, 7, 8, 10, 12],
      stones: [5, 6, 8, 10, 12, 15, 20],
    },
    unlock: { kind: "egg" },
    eggWeight: 5,
  },
  {
    id: "huyen-quy",
    name: "Huyền Quy",
    desc: "Rùa đen đuôi rắn, dựng cương khí che cho chủ.",
    element: "thuy",
    bite: 0.9,
    sprite: "pet-huyen-quy",
    talent: { kind: "ward", everySec: [45, 41, 37, 33, 29, 25, 20] },
    unlock: { kind: "zoneCleared", zoneId: "huyet-hai" },
    eggWeight: 20,
  },
  {
    id: "nguyet-tho",
    name: "Nguyệt Thố",
    desc: "Thỏ ngọc cung trăng, ở gần thì linh lực lưu chuyển nhanh hơn.",
    element: "moc",
    bite: 0.9,
    sprite: "pet-nguyet-tho",
    talent: { kind: "haste", pct: [3, 4, 5, 6, 7, 8, 10] },
    unlock: { kind: "wins", count: 40 },
    eggWeight: 20,
  },
  {
    id: "hoa-ky-lan",
    name: "Hỏa Kỳ Lân",
    desc: "Thụy thú mình lửa, vồ tới đâu lửa bén tới đó.",
    element: "hoa",
    bite: 1.2,
    sprite: "pet-hoa-ky-lan",
    talent: { kind: "burn", sec: 3, pct: [40, 48, 56, 65, 75, 87, 100] },
    unlock: { kind: "egg" },
    eggWeight: 5,
  },
  {
    id: "ty-huu",
    name: "Tỳ Hưu",
    desc: "Thú trấn trạch có cánh, càng gặp kẻ mạnh càng hăng.",
    element: "tho",
    bite: 1.1,
    sprite: "pet-ty-huu",
    talent: { kind: "hunter", pct: [4, 5, 6, 8, 10, 12, 15] },
    unlock: { kind: "elites", count: 300 },
    eggWeight: 20,
  },
];

/** Mã trứng trong kho chồng; phẩm của dòng là phẩm của con nở ra. */
export const PET_EGG = "trung-linh-thu";

export const PET_RULES = {
  /** Mỗi cấp tăng ngần này sát thương so với cấp 1. */
  perLevel: 0.05,
  /** Nhân sát thương theo phẩm. */
  qualityMult: [1, 1.15, 1.3, 1.5, 1.75, 2, 2.3] satisfies ByQuality,
  /** Cấp tối đa theo phẩm. */
  maxLevel: [10, 15, 20, 25, 30, 35, 40] satisfies ByQuality,
  /** Kinh nghiệm từ cấp L lên L+1 = levelExp × L. */
  levelExp: 20,
  /** Kinh nghiệm khi cho ăn, nhân đôi mỗi bậc phẩm thảo dược; thảo dược cùng hệ thêm nửa. */
  herbExp: 5,
  sameElement: 1.5,
  /** Cho ăn một con trùng; nhân ba mỗi bậc phẩm vì ba con ghép được một con bậc trên. */
  spareExp: 60,
  stonesPerExp: 2,
  /** Dung hợp: số con cùng loại, cùng phẩm để ra một con phẩm trên (tính cả con đang nuôi). */
  fuseCopies: 3,
  /** Trứng rơi: mỗi tinh anh, mỗi boss. */
  eggs: { eliteChance: 0.15, bossChance: 0.7 },
  /** Trong trận. */
  cooldownSec: 0.9,
  range: 200,
  biteRadius: 30,
  speed: 170,
} as const;

/** Bậc phẩm thấp nhất, phẩm của con nhận qua khế ước. */
export const PET_START_QUALITY: QualityId = "pham";
