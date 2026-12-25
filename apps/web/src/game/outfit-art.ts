import type { Look } from "@tt/shared";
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
  /** Áo ngắn: giữ quần của hình gốc. */
  readonly legs?: boolean;
  readonly cloak?: Offset;
  readonly hair?: Offset;
  readonly weapon: Offset;
  /** Vũ khí ở tay còn lại. */
  readonly weapon2?: Offset;
}

/** Khóa là mã bộ trong OUTFITS. */
export const OUTFIT_ART: Readonly<Record<string, OutfitArt>> = {
  "tinh-ha": { hand: "hand1", weapon: [-10, -18] },
  "kim-o": { hand: "hand1", weapon: [-12, -19] },
  "long-tuong": {
    hand: "hand1",
    upright: true,
    legs: true,
    hair: [0, -1],
    weapon: [1, 11],
    weapon2: [20, 11],
  },
  "tu-tieu": { hand: "hand2", weapon: [14, -16] },
  "thien-thu": { hand: "hand2", hair: [0, -1], weapon: [16, -17] },
  "thai-cuc": { hand: "hand1", upright: true, hair: [0, -1], weapon: [-9, 3] },
  "bach-thao": { hand: "hand1", upright: true, hair: [0, -1], weapon: [-5, -3] },
  "cuu-vi": { hand: "hand1", cloak: [-4, -2], hair: [0, -4], weapon: [-8, -20] },
  "kim-than": { hand: "hand1", cloak: [-6, -8], hair: [0, -1], weapon: [-8, -20] },
  "huyet-ma": { hand: "hand1", weapon: [-16, -20] },
};

/** Các cách mặc có dải động tác riêng, ngoài hình gốc. */
export const DRESSED: readonly Pick<Look, "robe" | "weapon">[] = [
  { robe: true, weapon: false },
  { robe: false, weapon: true },
  { robe: true, weapon: true },
];

/** Dải động tác của tu sĩ theo đồ đang hiện. */
export const lookSheet = (id: string, look: Pick<Look, "robe" | "weapon">): string =>
  look.robe || look.weapon
    ? `${dollSheet(id)}-${look.robe ? "y" : ""}${look.weapon ? "k" : ""}`
    : dollSheet(id);

export const phantomTexture = (id: string): string => `phap-tuong-${id}`;
/** Cỡ ảnh pháp tướng. */
export const PHANTOM = { w: 112, h: 104 } as const;
