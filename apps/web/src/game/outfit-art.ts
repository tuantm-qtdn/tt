import { type Look, outfitsOf } from "@tt/shared";
import { dollSheet } from "./doll-anim.ts";

type Offset = readonly [x: number, y: number];

/**
 * Hình ngoại trang trong `art/tu-ve/ngoai-trang/<mã bộ>/`: cloak, body, hair, weapon (và weapon2 khi
 * đeo hai tay). Ghi chỗ lệch của lớp to hơn hoặc nằm ngoài khung 32×32; bỏ trống là khít khung.
 */
export interface OutfitArt {
  readonly hand: "hand1" | "hand2";
  /** Pháp khí tròn, bình, găng giữ thẳng đứng; vũ khí dài thì xoay theo tay. */
  readonly upright?: boolean;
  /** Áo ngắn: mặc thêm quần `art/tu-ve/player/legs/<mã tu sĩ>.png`. */
  readonly legs?: boolean;
  readonly cloak?: Offset;
  /** Cả cái đầu: mặt, tóc và mũ. */
  readonly hair: Offset;
  readonly weapon: Offset;
  /** Vũ khí ở tay còn lại. */
  readonly weapon2?: Offset;
}

/** Khóa là mã bộ trong OUTFITS. */
export const OUTFIT_ART: Readonly<Record<string, OutfitArt>> = {
  "tinh-ha": { hand: "hand1", cloak: [-2, 6], hair: [10, -11], weapon: [-10, -18] },
  "kim-o": { hand: "hand1", cloak: [-2, 10], hair: [9, -13], weapon: [-12, -19] },
  "long-tuong": {
    hand: "hand1",
    upright: true,
    legs: true,
    cloak: [0, 5],
    hair: [10, -11],
    weapon: [1, 11],
    weapon2: [20, 11],
  },
  "tu-tieu": { hand: "hand2", cloak: [0, 6], hair: [9, -14], weapon: [14, -16] },
  "thien-thu": { hand: "hand2", cloak: [-9, -1], hair: [3, -12], weapon: [16, -17] },
  "thai-cuc": { hand: "hand1", upright: true, cloak: [-3, -10], hair: [7, -13], weapon: [-9, 3] },
  "bach-thao": { hand: "hand1", upright: true, cloak: [-1, 8], hair: [7, -9], weapon: [-5, -3] },
  "cuu-vi": { hand: "hand1", cloak: [-9, 6], hair: [9, -15], weapon: [-8, -20] },
  "kim-than": { hand: "hand1", cloak: [2, -14], hair: [10, -12], weapon: [-8, -20] },
  "huyet-ma": { hand: "hand1", cloak: [-6, 5], hair: [9, -14], weapon: [-16, -20] },
  "bach-hac": { hand: "hand1", cloak: [-4, 8], hair: [10, -12], weapon: [-11, -19] },
  "luu-ly": { hand: "hand1", cloak: [-7, 0], hair: [10, -14], weapon: [-12, -20] },
  "huyen-vu": {
    hand: "hand1",
    upright: true,
    legs: true,
    cloak: [1, 3],
    hair: [10, -12],
    weapon: [-7, 3],
  },
  "thanh-loi": { hand: "hand2", cloak: [-9, 1], hair: [9, -11], weapon: [10, -16] },
  "mac-van": { hand: "hand2", upright: true, cloak: [-3, 6], hair: [10, -13], weapon: [19, 4] },
  "cuu-cung": { hand: "hand1", cloak: [-3, 6], hair: [7, -11], weapon: [-12, -20] },
  "kim-thiem": { hand: "hand1", upright: true, cloak: [-3, 6], hair: [10, -11], weapon: [-9, -3] },
  "thuong-lang": { hand: "hand1", cloak: [-4, 5], hair: [9, -14], weapon: [-10, -8] },
  "minh-vuong": { hand: "hand1", cloak: [-3, -15], hair: [9, -13], weapon: [-13, -12] },
  "bach-cot": { hand: "hand1", cloak: [-7, 5], hair: [9, -15], weapon: [-14, -20] },
  "thuong-hai": { hand: "hand1", cloak: [-4, 6], hair: [9, -15], weapon: [-12, -20] },
  "thuy-nguyet": { hand: "hand1", upright: true, cloak: [-2, 2], hair: [8, -13], weapon: [-9, -3] },
  "tuyet-phach": { hand: "hand1", cloak: [-4, 5], hair: [10, -13], weapon: [-10, -20] },
  "bang-hoang": { hand: "hand1", upright: true, cloak: [-6, 7], hair: [9, -15], weapon: [-10, -2] },
  "khai-thien": { hand: "hand1", cloak: [-9, -5], hair: [9, -14], weapon: [-14, -20] },
  "hong-mong": { hand: "hand1", upright: true, cloak: [-4, -1], hair: [7, -15], weapon: [-7, 3] },
};

type Dress = Pick<Look, "robe" | "weapon">;

/** Các cách mặc của tu sĩ có dải động tác riêng, ngoài hình gốc. Áo và vũ khí khác bộ vẫn mặc chung được. */
export function dresses(id: string): readonly Dress[] {
  const sets = [null, ...outfitsOf(id).map((o) => o.id)];
  return sets
    .flatMap((robe) => sets.map((weapon) => ({ robe, weapon })))
    .filter((d) => d.robe !== null || d.weapon !== null);
}

/** Dải động tác của tu sĩ theo đồ đang hiện. */
export const lookSheet = (id: string, { robe, weapon }: Dress): string =>
  robe || weapon ? `${dollSheet(id)}-${robe ?? "goc"}-${weapon ?? "goc"}` : dollSheet(id);

export const phantomTexture = (id: string): string => `phap-tuong-${id}`;
/** Cỡ ảnh pháp tướng. */
export const PHANTOM = { w: 112, h: 104 } as const;

export const wingTexture = (id: string): string => `canh-${id}`;
/** Cỡ ảnh cánh và chỗ góc trên trái của nó trên hình gốc 32×32. */
export const WING = { w: 72, h: 56, ox: -20, oy: -22 } as const;
export const trailTexture = (id: string): string => `vet-${id}`;
/** Cỡ ảnh một dấu chân. */
export const TRAIL = { w: 16, h: 12 } as const;

/** Hào quang trong trận: bán kính và độ lệch dọc so với tâm người. Không ghi ở đây thì theo mặc định. */
export const AURA_IN_RUN: Readonly<Record<string, { radius: number; dy: number }>> = {
  "nhat-thuc": { radius: 40, dy: -18 },
  "linh-hoa": { radius: 42, dy: 14 },
  "van-vu": { radius: 38, dy: 2 },
  "thong-thien": { radius: 36, dy: -8 },
  "linh-ngu": { radius: 40, dy: 0 },
};
