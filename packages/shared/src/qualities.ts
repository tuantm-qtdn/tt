/** 7 bậc phẩm chất dùng chung cho mọi thứ trong game (tài liệu thiết kế, mục 1.1). */
export const QUALITIES = [
  { tier: 1, id: "pham", name: "Phàm phẩm", color: "#9CA3AF", statMultiplier: 1.0, affixCount: 0 },
  { tier: 2, id: "linh", name: "Linh phẩm", color: "#4ADE80", statMultiplier: 1.3, affixCount: 1 },
  {
    tier: 3,
    id: "huyen",
    name: "Huyền phẩm",
    color: "#60A5FA",
    statMultiplier: 1.7,
    affixCount: 2,
  },
  { tier: 4, id: "dia", name: "Địa phẩm", color: "#C084FC", statMultiplier: 2.2, affixCount: 3 },
  {
    tier: 5,
    id: "thien",
    name: "Thiên phẩm",
    color: "#FBBF24",
    statMultiplier: 2.9,
    affixCount: 4,
  },
  { tier: 6, id: "tien", name: "Tiên phẩm", color: "#F87171", statMultiplier: 3.8, affixCount: 5 },
  { tier: 7, id: "than", name: "Thần phẩm", color: "#FACC15", statMultiplier: 5.0, affixCount: 5 },
] as const;

export type Quality = (typeof QUALITIES)[number];
export type QualityId = Quality["id"];
