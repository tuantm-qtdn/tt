import type { Herb, Recipe } from "./schema.ts";

/** Luật luyện đan (mục 1.7). */
export const ALCHEMY_RULES = {
  /** Tỉ lệ thành công = gốc + perLevel × (Đan thuật − cấp đan phương) + bonus lò, kẹp min..max. */
  perLevel: 0.05,
  minChance: 0.05,
  maxChance: 0.95,
  /** Cơ hội viên đan lên một bậc phẩm so với thảo dược thấp nhất. */
  qualityUpChance: 0.1,
  /** Kinh nghiệm Đan thuật mỗi lần luyện (cả khi thất bại): base + perRecipeLevel × cấp đan phương. */
  exp: { base: 10, perRecipeLevel: 5 },
  /** Kinh nghiệm để lên cấp L+1 = levelExp × L. Cấp bắt đầu là 1. */
  levelExp: 100,
  maxLevel: 30,
  /** Luyện một lần tối đa bao nhiêu mẻ. */
  maxBatch: 50,
  /**
   * Đan độc: mỗi viên tu vi đan cộng `perPill × bậc phẩm`; trên `threshold` thì mỗi điểm vượt giảm
   * `penaltyPerPoint` hiệu quả, thấp nhất `minEfficiency`. Giảm `decayPerRun` sau mỗi trận.
   */
  toxicity: {
    perPill: 1,
    threshold: 10,
    penaltyPerPoint: 0.05,
    minEfficiency: 0.2,
    decayPerRun: 1,
  },
} as const;

/** Lò đan theo bậc phẩm 1..7: cộng tỉ lệ thành công và cơ hội lên phẩm. Lò Phàm ai cũng có. */
export const FURNACES: readonly {
  tier: number;
  name: string;
  chance: number;
  qualityUp: number;
}[] = [
  { tier: 1, name: "Lò đất nung", chance: 0, qualityUp: 0 },
  { tier: 2, name: "Lò đồng xanh", chance: 0.03, qualityUp: 0.02 },
  { tier: 3, name: "Lò huyền thiết", chance: 0.06, qualityUp: 0.04 },
  { tier: 4, name: "Lò địa hỏa", chance: 0.1, qualityUp: 0.06 },
  { tier: 5, name: "Lò thiên cương", chance: 0.14, qualityUp: 0.08 },
  { tier: 6, name: "Lò tiên đỉnh", chance: 0.18, qualityUp: 0.1 },
  { tier: 7, name: "Thần lô Bát Quái", chance: 0.22, qualityUp: 0.12 },
];
/** Mã lò đan trong kho chồng (phẩm của dòng là phẩm của lò). */
export const FURNACE_CODE = "lo-dan";

const NORMAL_HERBS: readonly Omit<Herb, "source">[] = [
  {
    id: "linh-chi",
    name: "Linh Chi",
    desc: "Nấm linh mọc dưới gốc tùng già.",
    element: "moc",
    zoneTier: 1,
  },
  {
    id: "huyet-sam",
    name: "Huyết Sâm",
    desc: "Sâm đỏ như máu, bổ khí huyết.",
    element: "hoa",
    zoneTier: 1,
  },
  {
    id: "bang-tam-thao",
    name: "Băng Tâm Thảo",
    desc: "Cỏ mọc bên suối lạnh, lá trong như băng.",
    element: "thuy",
    zoneTier: 1,
  },
  {
    id: "kim-tuyen-hoa",
    name: "Kim Tuyến Hoa",
    desc: "Hoa có gân vàng như sợi kim tuyến.",
    element: "kim",
    zoneTier: 1,
  },
  {
    id: "hoang-tinh",
    name: "Hoàng Tinh",
    desc: "Củ vàng dưới đất, nuôi căn cơ.",
    element: "tho",
    zoneTier: 1,
  },
  {
    id: "tu-van-diep",
    name: "Tử Vân Diệp",
    desc: "Lá tím như mây chiều, hái ở đỉnh núi.",
    element: "moc",
    zoneTier: 2,
  },
  {
    id: "xich-diem-qua",
    name: "Xích Diễm Quả",
    desc: "Quả mọc cạnh miệng núi lửa.",
    element: "hoa",
    zoneTier: 2,
  },
  {
    id: "long-tu-thao",
    name: "Long Tu Thảo",
    desc: "Cỏ dài như râu rồng, mọc nơi long mạch.",
    element: "thuy",
    zoneTier: 2,
  },
  {
    id: "thien-tinh-thach",
    name: "Thiên Tinh Thạch",
    desc: "Đá rơi từ trời, chứa tinh khí.",
    element: "kim",
    zoneTier: 3,
  },
  {
    id: "cuu-chuyen-tham",
    name: "Cửu Chuyển Sâm",
    desc: "Sâm trăm năm, rễ xoắn chín vòng.",
    element: "tho",
    zoneTier: 3,
  },
];

export const HERBS: readonly Herb[] = [
  ...NORMAL_HERBS.map((h): Herb => ({ ...h, source: "any" })),
  {
    id: "loi-am-thao",
    name: "Lôi Âm Thảo",
    desc: "Cỏ hút sấm sét, yêu thú mạnh hay canh giữ. Nguyên liệu của đan hỗ trợ độ kiếp.",
    element: "kim",
    zoneTier: 1,
    source: "boss",
  },
];

const bt = (id: string, name: string, level: number, herbs: Recipe["herbs"]): Recipe => ({
  id,
  name,
  desc: `Đan đột phá lên ${name.replace(/ Đan$/, "")}.`,
  level,
  baseChance: 0.6,
  herbs,
  effect: { kind: "breakthrough" },
});

/** Mã đan xóa Tâm ma. */
export const CLEANSE_PILL = "thanh-tam-dan";

/** 20 đan phương. Mã đan đột phá trùng mã trong BREAKTHROUGH_PILLS. */
export const RECIPES: readonly Recipe[] = [
  // Tu vi đan
  {
    id: "tu-khi-dan",
    name: "Tụ Khí Đan",
    desc: "Tụ linh khí vào đan điền, cộng tu vi.",
    level: 1,
    baseChance: 0.85,
    herbs: [
      { herb: "linh-chi", qty: 2 },
      { herb: "hoang-tinh", qty: 1 },
    ],
    effect: { kind: "cultivation", pct: 3 },
  },
  {
    id: "ngung-nguyen-dan",
    name: "Ngưng Nguyên Đan",
    desc: "Ngưng nguyên khí, cộng nhiều tu vi.",
    level: 6,
    baseChance: 0.75,
    herbs: [
      { herb: "tu-van-diep", qty: 2 },
      { herb: "huyet-sam", qty: 2 },
    ],
    effect: { kind: "cultivation", pct: 4.5 },
  },
  {
    id: "thai-thanh-dan",
    name: "Thái Thanh Đan",
    desc: "Đan thượng thừa, một viên bằng nửa tháng khổ tu.",
    level: 12,
    baseChance: 0.65,
    herbs: [
      { herb: "cuu-chuyen-tham", qty: 2 },
      { herb: "long-tu-thao", qty: 2 },
    ],
    effect: { kind: "cultivation", pct: 6 },
  },
  // Đột phá đan
  bt("truc-co-dan", "Trúc Cơ Đan", 2, [
    { herb: "hoang-tinh", qty: 2 },
    { herb: "linh-chi", qty: 2 },
  ]),
  bt("ket-dan-dan", "Kết Đan Đan", 5, [
    { herb: "huyet-sam", qty: 3 },
    { herb: "kim-tuyen-hoa", qty: 2 },
  ]),
  bt("nguyen-anh-dan", "Nguyên Anh Đan", 8, [
    { herb: "tu-van-diep", qty: 3 },
    { herb: "bang-tam-thao", qty: 3 },
  ]),
  bt("hoa-than-dan", "Hóa Thần Đan", 11, [
    { herb: "xich-diem-qua", qty: 3 },
    { herb: "long-tu-thao", qty: 3 },
  ]),
  bt("luyen-hu-dan", "Luyện Hư Đan", 14, [
    { herb: "thien-tinh-thach", qty: 2 },
    { herb: "tu-van-diep", qty: 4 },
  ]),
  bt("hop-the-dan", "Hợp Thể Đan", 17, [
    { herb: "cuu-chuyen-tham", qty: 3 },
    { herb: "xich-diem-qua", qty: 4 },
  ]),
  bt("dai-thua-dan", "Đại Thừa Đan", 20, [
    { herb: "thien-tinh-thach", qty: 4 },
    { herb: "long-tu-thao", qty: 4 },
  ]),
  bt("do-kiep-dan", "Độ Kiếp Đan", 23, [
    { herb: "thien-tinh-thach", qty: 5 },
    { herb: "cuu-chuyen-tham", qty: 5 },
  ]),
  // Đan hỗ trợ độ kiếp
  {
    id: "ngung-than-dan",
    name: "Ngưng Thần Đan",
    desc: "Định thần trước thiên kiếp, tăng tỉ lệ độ kiếp.",
    level: 3,
    baseChance: 0.8,
    herbs: [
      { herb: "loi-am-thao", qty: 1 },
      { herb: "linh-chi", qty: 2 },
    ],
    effect: { kind: "tribulation", stat: "chance", value: 0.06, perTier: 0.01 },
  },
  {
    id: "ho-mach-dan",
    name: "Hộ Mạch Đan",
    desc: "Giữ kinh mạch khi thiên lôi đánh xuống. Thất bại thì mất ít tu vi hơn, không bị Tâm ma.",
    level: 5,
    baseChance: 0.75,
    herbs: [
      { herb: "loi-am-thao", qty: 2 },
      { herb: "huyet-sam", qty: 2 },
    ],
    effect: { kind: "tribulation", stat: "guard", value: 0.5, perTier: 0.1 },
  },
  {
    id: "ti-loi-dan",
    name: "Tị Lôi Đan",
    desc: "Dẫn bớt thiên lôi đi nơi khác, tăng nhiều tỉ lệ độ kiếp.",
    level: 9,
    baseChance: 0.65,
    herbs: [
      { herb: "loi-am-thao", qty: 3 },
      { herb: "tu-van-diep", qty: 2 },
    ],
    effect: { kind: "tribulation", stat: "chance", value: 0.1, perTier: 0.02 },
  },
  // Xóa Tâm ma. Chỉ cần thảo dược thường, vì người đang bị Tâm ma khó hạ boss.
  {
    id: CLEANSE_PILL,
    name: "Thanh Tâm Đan",
    desc: "Tĩnh tâm, xua tan Tâm ma sau khi độ kiếp thất bại.",
    level: 3,
    baseChance: 0.8,
    herbs: [
      { herb: "bang-tam-thao", qty: 3 },
      { herb: "hoang-tinh", qty: 2 },
    ],
    effect: { kind: "cleanse" },
  },
  // Buff đan
  {
    id: "cuong-luc-dan",
    name: "Cuồng Lực Đan",
    desc: "Trận kế tiếp sát thương tăng.",
    level: 2,
    baseChance: 0.8,
    herbs: [
      { herb: "huyet-sam", qty: 2 },
      { herb: "kim-tuyen-hoa", qty: 1 },
    ],
    effect: { kind: "buff", stat: "might", value: 10, runs: 1 },
  },
  {
    id: "kim-cang-dan",
    name: "Kim Cang Đan",
    desc: "Trận kế tiếp sinh lực tăng.",
    level: 2,
    baseChance: 0.8,
    herbs: [
      { herb: "hoang-tinh", qty: 2 },
      { herb: "kim-tuyen-hoa", qty: 1 },
    ],
    effect: { kind: "buff", stat: "hpPct", value: 15, runs: 1 },
  },
  {
    id: "phong-hanh-dan",
    name: "Phong Hành Đan",
    desc: "Hai trận kế tiếp đi nhanh hơn.",
    level: 4,
    baseChance: 0.8,
    herbs: [
      { herb: "bang-tam-thao", qty: 2 },
      { herb: "linh-chi", qty: 1 },
    ],
    effect: { kind: "buff", stat: "spd", value: 8, runs: 2 },
  },
  {
    id: "phuc-duyen-dan",
    name: "Phúc Duyên Đan",
    desc: "Trận kế tiếp cơ duyên tăng, đồ rơi tốt hơn.",
    level: 7,
    baseChance: 0.7,
    herbs: [
      { herb: "tu-van-diep", qty: 2 },
      { herb: "kim-tuyen-hoa", qty: 2 },
    ],
    effect: { kind: "buff", stat: "luck", value: 20, runs: 1 },
  },
  // Tẩy tủy
  {
    id: "tay-tuy-dan",
    name: "Tẩy Tủy Đan",
    desc: "Rửa sạch kinh mạch, roll lại linh căn. Cần Thiên phẩm trở lên.",
    level: 15,
    baseChance: 0.5,
    herbs: [
      { herb: "cuu-chuyen-tham", qty: 3 },
      { herb: "thien-tinh-thach", qty: 3 },
      { herb: "long-tu-thao", qty: 3 },
    ],
    effect: { kind: "reroot", minTier: 5 },
  },
];
