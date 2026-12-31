/**
 * Hình gốc của tu sĩ, khi chưa mặc ngoại trang. Mỗi lớp là một file `art/tu-ve/player/<phần>/<mã>.png`;
 * áo và chân khít khung 32×32, các lớp khác được tràn ra ngoài nên ghi chỗ lệch. Đầu, kể cả mặt, nằm
 * trong lớp tóc vì cao quá khung.
 */
export interface DollPart {
  readonly part: string;
  /** Chỗ góc trên trái của lớp trên khung 32×32. */
  readonly at?: readonly [x: number, y: number];
}

/** Chồng từ dưới lên. Khóa là mã tu sĩ. */
export const DOLL_ART: Readonly<Record<string, readonly DollPart[]>> = {
  "kiem-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -8] },
    { part: "hand1", at: [2, -16] },
  ],
  "hoa-phap-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -9] },
    { part: "hand1/misc", at: [1, 4] },
  ],
  "the-tu": [
    { part: "cloak", at: [-1, 4] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -9] },
    { part: "hand1/misc", at: [2, 14] },
    { part: "hand2/misc", at: [21, 14] },
  ],
  "loi-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -10] },
    { part: "hand2", at: [19, -6] },
  ],
  "phu-tu": [
    { part: "cloak", at: [-2, -6] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [6, -11] },
    { part: "hand2/misc", at: [23, -1] },
  ],
  "tran-tu": [
    { part: "cloak", at: [-3, -8] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -11] },
    { part: "hand1/misc", at: [-2, 10] },
  ],
  "dan-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -8] },
    { part: "hand1/misc", at: [-1, 4] },
  ],
  "ngu-thu-su": [
    { part: "cloak", at: [-3, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -13] },
    { part: "hand1", at: [2, -16] },
  ],
  "phat-tu": [
    { part: "cloak", at: [4, -12] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [9, -7] },
    { part: "hand1", at: [-2, -9] },
  ],
  "ma-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [9, -11] },
    { part: "hand1", at: [-14, -12] },
  ],
  "thuy-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -10] },
    { part: "hand1", at: [-5, -1] },
  ],
  "bang-tu": [
    { part: "cloak", at: [-1, 1] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -11] },
    { part: "hand1", at: [-2, -15] },
  ],
  "hon-don-tu": [
    { part: "cloak", at: [0, -12] },
    { part: "base" },
    { part: "body" },
    { part: "hair", at: [10, -8] },
    { part: "hand1/misc", at: [-5, 8] },
  ],
};

export const dollPath = (id: string, part: string): string => `tu-ve/player/${part}/${id}.png`;
