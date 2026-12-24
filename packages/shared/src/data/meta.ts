import type { MetaNode } from "./schema.ts";

/**
 * Giá các nút gần gốc nhân ít, nút sau nhân nhiều, còn mỗi cấp sau tăng chậm hơn. Giá cũ quá rẻ ở cấp đầu: vài trận đã
 * mở được nửa cây. Số chọn theo linh thạch bot kiếm được qua từng trận.
 */
const PRICE = 5;
const EARLY_PRICE: Readonly<Record<string, number>> = {
  "linh-mach-goc": 2,
  "kim-phong": 3,
  "kim-than-ho": 3,
  "tu-linh-khi": 3,
  "sat-y": 4,
  "phong-mang": 4,
  "van-moc": 4,
  "than-tuc": 4,
  "ngo-tinh-sau": 4,
};
const GROWTH_KEEP = 0.75;

/** Giá trước khi đổi, để Tẩy tủy hoàn đúng số đã trả cho cấp mua từ hồi đó. */
export const OLD_META_COST = new Map<string, MetaNode["cost"]>();

const n = (
  id: string,
  name: string,
  desc: string,
  x: number,
  y: number,
  requires: string[],
  maxLevel: number,
  base: number,
  effect: MetaNode["effect"],
  growth = 1.6,
): MetaNode => {
  OLD_META_COST.set(id, { base, growth });
  const cost = {
    base: base * (EARLY_PRICE[id] ?? PRICE),
    growth: Math.round((1 + (growth - 1) * GROWTH_KEEP) * 1000) / 1000,
  };
  return { id, name, desc, x, y, requires, maxLevel, cost, effect };
};

/**
 * 42 nút Linh mạch. Gốc ở giữa (x 0), ba nhánh: công (trái), thủ (giữa), cơ duyên (phải).
 * Hàng 0 đến 4 là tầng ngoài (chỉ số); hàng 5 trở xuống là tầng sâu: Ngũ hành, cương khí, thưởng
 * sau trận, rồi ba Đạo quả ở đáy chỉ chọn được một.
 */
export const META_NODES: readonly MetaNode[] = [
  n("linh-mach-goc", "Linh Mạch Chi Nguyên", "Khai mở linh mạch: sinh lực +.", 0, 0, [], 5, 100, {
    kind: "stat",
    stat: "hp",
    perLevel: 10,
  }),
  // Nhánh công
  n("kim-phong", "Kim Phong", "Công +.", -1, 1, ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "atk",
    perLevel: 1,
  }),
  n("sat-y", "Sát Ý", "Sát thương +%.", -2, 2, ["kim-phong"], 10, 250, {
    kind: "stat",
    stat: "might",
    perLevel: 2,
  }),
  n("phong-mang", "Phong Mang", "Bạo kích +%.", -1, 2, ["kim-phong"], 10, 250, {
    kind: "stat",
    stat: "crit",
    perLevel: 1,
  }),
  n("huyet-sat", "Huyết Sát", "Bạo thương +%.", -1, 3, ["phong-mang"], 10, 400, {
    kind: "stat",
    stat: "critDmg",
    perLevel: 5,
  }),
  n(
    "phan-quang",
    "Phân Quang",
    "Số đạn +1.",
    -2,
    3,
    ["sat-y"],
    2,
    3000,
    { kind: "stat", stat: "amount", perLevel: 1 },
    3,
  ),
  n("ngung-tu", "Ngưng Tụ", "Giảm hồi chiêu %.", -3, 3, ["sat-y"], 5, 600, {
    kind: "stat",
    stat: "cooldown",
    perLevel: 2,
  }),
  n("quang-vuc", "Quảng Vực", "Diện tích +%.", -2, 4, ["phan-quang"], 5, 800, {
    kind: "stat",
    stat: "area",
    perLevel: 4,
  }),
  n("truong-loi", "Trường Lôi", "Thời lượng +%.", -3, 4, ["ngung-tu"], 5, 800, {
    kind: "stat",
    stat: "duration",
    perLevel: 5,
  }),
  // Nhánh thủ
  n("kim-than-ho", "Kim Thân Hộ", "Thủ +.", 0, 1, ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "def",
    perLevel: 1,
  }),
  n("van-moc", "Vạn Mộc", "Sinh lực +%.", 0, 2, ["kim-than-ho"], 10, 300, {
    kind: "stat",
    stat: "hpPct",
    perLevel: 2,
  }),
  n("hoi-xuan", "Hồi Xuân", "Hồi sinh lực mỗi giây.", 0, 3, ["van-moc"], 5, 500, {
    kind: "stat",
    stat: "regen",
    perLevel: 0.2,
  }),
  n("huyet-hai", "Huyết Hải", "Hút máu +%.", 1, 3, ["van-moc"], 5, 700, {
    kind: "stat",
    stat: "lifesteal",
    perLevel: 0.4,
  }),
  n(
    "bat-diet",
    "Bất Diệt",
    "Hồi sinh một lần mỗi trận.",
    0,
    4,
    ["hoi-xuan"],
    3,
    5000,
    { kind: "revive", hpPctPerLevel: 15 },
    2.5,
  ),
  n("anh-bo", "Ảnh Bộ", "Né +%.", 1, 4, ["huyet-hai"], 5, 900, {
    kind: "stat",
    stat: "dodge",
    perLevel: 1,
  }),
  // Nhánh cơ duyên
  n("tu-linh-khi", "Tụ Linh Khí", "Tầm hút +%.", 1, 1, ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "magnet",
    perLevel: 8,
  }),
  n("than-tuc", "Thần Tốc", "Tốc độ di chuyển +%.", 2, 2, ["tu-linh-khi"], 5, 300, {
    kind: "stat",
    stat: "spd",
    perLevel: 2,
  }),
  n("ngo-tinh-sau", "Ngộ Tính", "Linh khí nhận +%.", 1, 2, ["tu-linh-khi"], 10, 300, {
    kind: "stat",
    stat: "growth",
    perLevel: 3,
  }),
  n("phuc-duyen", "Phúc Duyên", "Cơ duyên +.", 2, 3, ["than-tuc"], 10, 400, {
    kind: "stat",
    stat: "luck",
    perLevel: 5,
  }),
  n(
    "lam-moi",
    "Thiên Cơ",
    "Thêm 1 lượt làm mới.",
    3,
    3,
    ["than-tuc"],
    3,
    1500,
    { kind: "rerolls", perLevel: 1 },
    2,
  ),
  n(
    "cam-thuat",
    "Cấm Thuật",
    "Thêm 1 lượt cấm.",
    3,
    4,
    ["lam-moi"],
    3,
    2000,
    { kind: "banishes", perLevel: 1 },
    2,
  ),
  n(
    "thien-menh",
    "Thiên Mệnh",
    "Cơ duyên + nhiều.",
    2,
    4,
    ["phuc-duyen"],
    5,
    2500,
    { kind: "stat", stat: "luck", perLevel: 10 },
    2,
  ),
  // Tầng sâu, nhánh công
  n("tram-yeu", "Trảm Yêu", "Sát thương lên tinh anh và boss +%.", -1, 4, ["huyet-sat"], 10, 600, {
    kind: "bossDamage",
    perLevel: 4,
  }),
  ...(
    [
      ["kim-linh", "Kim Linh Mạch", "hệ Kim", -5, "truong-loi", "kim"],
      ["moc-linh", "Mộc Linh Mạch", "hệ Mộc", -4, "truong-loi", "moc"],
      ["thuy-linh", "Thủy Linh Mạch", "hệ Thủy", -3, "truong-loi", "thuy"],
      ["hoa-linh", "Hỏa Linh Mạch", "hệ Hỏa", -2, "quang-vuc", "hoa"],
      ["tho-linh", "Thổ Linh Mạch", "hệ Thổ", -1, "quang-vuc", "tho"],
    ] as const
  ).map(([id, name, he, x, from, element]) =>
    n(id, name, `Sát thương thần thông ${he} +%.`, x, 5, [from], 10, 500, {
      kind: "element",
      element,
      perLevel: 3,
    }),
  ),
  n(
    "ngu-hanh-quy-nhat",
    "Ngũ Hành Quy Nhất",
    "Khai đủ năm linh mạch thì ngũ hành hợp một: mọi sát thương +%.",
    -3,
    6,
    ["kim-linh", "moc-linh", "thuy-linh", "hoa-linh", "tho-linh"],
    5,
    4000,
    { kind: "stat", stat: "might", perLevel: 4 },
    1.8,
  ),
  // Tầng sâu, nhánh thủ
  n("kim-cang-than", "Kim Cang Thân", "Thủ +.", 0, 5, ["bat-diet"], 10, 1200, {
    kind: "stat",
    stat: "def",
    perLevel: 2,
  }),
  n(
    "cuong-khi",
    "Hộ Thể Cương Khí",
    "Cương khí đỡ trọn một đòn, cấp càng cao tụ lại càng nhanh.",
    0,
    6,
    ["kim-cang-than"],
    5,
    4000,
    { kind: "ward", base: 60, perLevel: 8 },
    1.8,
  ),
  n("duoc-the", "Dược Thể", "Nhặt đan trong trận hồi thêm %.", 1, 5, ["anh-bo"], 5, 1000, {
    kind: "healPct",
    perLevel: 10,
  }),
  n("truong-sinh-the", "Trường Sinh Thể", "Sinh lực +%.", 1, 6, ["duoc-the"], 10, 1500, {
    kind: "stat",
    stat: "hpPct",
    perLevel: 2,
  }),
  // Tầng sâu, nhánh cơ duyên
  n("tu-bao", "Tụ Bảo", "Linh thạch sau trận +%.", 2, 5, ["thien-menh"], 10, 1000, {
    kind: "stonesPct",
    perLevel: 4,
  }),
  n("dao-co", "Đạo Cơ", "Tu vi sau trận +%.", 3, 5, ["cam-thuat"], 10, 1200, {
    kind: "expPct",
    perLevel: 3,
  }),
  n("ngo-dao-tam", "Ngộ Đạo Tâm", "Ngộ đạo sau trận +%.", 4, 5, ["cam-thuat"], 10, 1200, {
    kind: "insightPct",
    perLevel: 5,
  }),
  n(
    "linh-dien",
    "Linh Điền",
    "Mỗi trận sống từ 3 phút hái thêm 1 thảo dược.",
    2,
    6,
    ["tu-bao"],
    3,
    3000,
    { kind: "herbs", perLevel: 1 },
    2,
  ),
  n(
    "tien-thien",
    "Tiên Thiên Khí",
    "Vào trận được chọn miễn phí một thần thông hoặc bị động.",
    3,
    6,
    ["dao-co"],
    3,
    5000,
    { kind: "startPicks", perLevel: 1 },
    2.5,
  ),
  n(
    "thien-nhan",
    "Thiên Nhãn",
    "Mỗi lần lên cấp thêm 1 lựa chọn.",
    4,
    6,
    ["ngo-dao-tam"],
    1,
    20000,
    {
      kind: "choices",
      perLevel: 1,
    },
  ),
  // Đạo quả: ba nút chung nhóm, chỉ chọn một. Tẩy tủy để đổi.
  ...(
    [
      [
        "sat-dao",
        "Đạo Quả: Sát",
        "Lấy công làm thủ: sát thương +25%, sinh lực −15%.",
        -3,
        "ngu-hanh-quy-nhat",
        [
          { stat: "might", value: 25 },
          { stat: "hpPct", value: -15 },
        ],
      ],
      [
        "ho-dao",
        "Đạo Quả: Hộ",
        "Vững như núi: sinh lực +30%, hồi 2 sinh lực mỗi giây, sát thương −10%.",
        0,
        "cuong-khi",
        [
          { stat: "hpPct", value: 30 },
          { stat: "regen", value: 2 },
          { stat: "might", value: -10 },
        ],
      ],
      [
        "duyen-dao",
        "Đạo Quả: Duyên",
        "Thuận theo thiên cơ: cơ duyên +25, linh khí +20%, sát thương −10%.",
        3,
        "tien-thien",
        [
          { stat: "luck", value: 25 },
          { stat: "growth", value: 20 },
          { stat: "might", value: -10 },
        ],
      ],
    ] as const
  ).map(([id, name, desc, x, from, stats]) => ({
    ...n(id, name, desc, x, 7, [from], 1, 25000, {
      kind: "stats" as const,
      stats: stats.map((s) => ({ ...s })),
    }),
    exclusive: "dao-qua",
  })),
];
