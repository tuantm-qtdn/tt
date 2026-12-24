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
  "long-khi": 3,
  "sat-y": 4,
  "phong-mang": 4,
  "van-moc": 4,
  "than-tuc": 4,
  "ngo-tinh-sau": 4,
  "long-lan": 4,
};
const GROWTH_KEEP = 0.75;

/** Giá trước khi đổi, để Tẩy tủy hoàn đúng số đã trả cho cấp mua từ hồi đó. */
export const OLD_META_COST = new Map<string, MetaNode["cost"]>();

const n = (
  id: string,
  name: string,
  desc: string,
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
  return { id, name, desc, requires, maxLevel, cost, effect };
};

/** Đường tắt hai chiều: mở một đầu là mở được đầu kia. Năm hệ nối vòng theo tương sinh. */
const SHORTCUTS: readonly (readonly [string, string])[] = [
  ["truong-loi", "quang-vuc"],
  ["kim-linh", "thuy-linh"],
  ["thuy-linh", "moc-linh"],
  ["moc-linh", "hoa-linh"],
  ["hoa-linh", "tho-linh"],
  ["tho-linh", "kim-linh"],
];

/**
 * 52 nút Linh mạch: một gốc và bốn hình, là kiếm (công), khiên (thủ), hoa sen (cơ duyên) và rồng.
 * Vị trí từng nút ở apps/web (linh-mach-map.ts).
 */
const NODES: readonly MetaNode[] = [
  n("linh-mach-goc", "Linh Mạch Chi Nguyên", "Khai mở linh mạch: sinh lực +.", [], 5, 100, {
    kind: "stat",
    stat: "hp",
    perLevel: 10,
  }),
  // Nhánh công
  n("kim-phong", "Kim Phong", "Công +.", ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "atk",
    perLevel: 1,
  }),
  n("sat-y", "Sát Ý", "Sát thương +%.", ["kim-phong"], 10, 250, {
    kind: "stat",
    stat: "might",
    perLevel: 2,
  }),
  n("phong-mang", "Phong Mang", "Bạo kích +%.", ["kim-phong"], 10, 250, {
    kind: "stat",
    stat: "crit",
    perLevel: 1,
  }),
  n("huyet-sat", "Huyết Sát", "Bạo thương +%.", ["phong-mang"], 10, 400, {
    kind: "stat",
    stat: "critDmg",
    perLevel: 5,
  }),
  n(
    "phan-quang",
    "Phân Quang",
    "Số đạn +1.",
    ["sat-y"],
    2,
    3000,
    { kind: "stat", stat: "amount", perLevel: 1 },
    3,
  ),
  n("ngung-tu", "Ngưng Tụ", "Giảm hồi chiêu %.", ["sat-y"], 5, 600, {
    kind: "stat",
    stat: "cooldown",
    perLevel: 2,
  }),
  n("quang-vuc", "Quảng Vực", "Diện tích +%.", ["phan-quang"], 5, 800, {
    kind: "stat",
    stat: "area",
    perLevel: 4,
  }),
  n("truong-loi", "Trường Lôi", "Thời lượng +%.", ["ngung-tu"], 5, 800, {
    kind: "stat",
    stat: "duration",
    perLevel: 5,
  }),
  // Nhánh thủ
  n("kim-than-ho", "Kim Thân Hộ", "Thủ +.", ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "def",
    perLevel: 1,
  }),
  n("van-moc", "Vạn Mộc", "Sinh lực +%.", ["kim-than-ho"], 10, 300, {
    kind: "stat",
    stat: "hpPct",
    perLevel: 2,
  }),
  n("hoi-xuan", "Hồi Xuân", "Hồi sinh lực mỗi giây.", ["van-moc"], 5, 500, {
    kind: "stat",
    stat: "regen",
    perLevel: 0.2,
  }),
  n("huyet-hai", "Huyết Hải", "Hút máu +%.", ["van-moc"], 5, 700, {
    kind: "stat",
    stat: "lifesteal",
    perLevel: 0.4,
  }),
  n(
    "bat-diet",
    "Bất Diệt",
    "Hồi sinh một lần mỗi trận.",
    ["hoi-xuan"],
    3,
    5000,
    { kind: "revive", hpPctPerLevel: 15 },
    2.5,
  ),
  n("anh-bo", "Ảnh Bộ", "Né +%.", ["huyet-hai"], 5, 900, {
    kind: "stat",
    stat: "dodge",
    perLevel: 1,
  }),
  // Nhánh cơ duyên
  n("tu-linh-khi", "Tụ Linh Khí", "Tầm hút +%.", ["linh-mach-goc"], 10, 150, {
    kind: "stat",
    stat: "magnet",
    perLevel: 8,
  }),
  n("than-tuc", "Thần Tốc", "Tốc độ di chuyển +%.", ["tu-linh-khi"], 5, 300, {
    kind: "stat",
    stat: "spd",
    perLevel: 2,
  }),
  n("ngo-tinh-sau", "Ngộ Tính", "Linh khí nhận +%.", ["tu-linh-khi"], 10, 300, {
    kind: "stat",
    stat: "growth",
    perLevel: 3,
  }),
  n("phuc-duyen", "Phúc Duyên", "Cơ duyên +.", ["than-tuc"], 10, 400, {
    kind: "stat",
    stat: "luck",
    perLevel: 5,
  }),
  n(
    "lam-moi",
    "Thiên Cơ",
    "Thêm 1 lượt làm mới.",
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
    ["phuc-duyen"],
    5,
    2500,
    { kind: "stat", stat: "luck", perLevel: 10 },
    2,
  ),
  // Tầng sâu, nhánh công
  n("tram-yeu", "Trảm Yêu", "Sát thương lên tinh anh và boss +%.", ["huyet-sat"], 10, 600, {
    kind: "bossDamage",
    perLevel: 4,
  }),
  ...(
    [
      ["kim-linh", "Kim Linh Mạch", "hệ Kim", "truong-loi", "kim"],
      ["moc-linh", "Mộc Linh Mạch", "hệ Mộc", "truong-loi", "moc"],
      ["thuy-linh", "Thủy Linh Mạch", "hệ Thủy", "truong-loi", "thuy"],
      ["hoa-linh", "Hỏa Linh Mạch", "hệ Hỏa", "quang-vuc", "hoa"],
      ["tho-linh", "Thổ Linh Mạch", "hệ Thổ", "quang-vuc", "tho"],
    ] as const
  ).map(([id, name, he, from, element]) =>
    n(id, name, `Sát thương thần thông ${he} +%.`, [from], 10, 500, {
      kind: "element",
      element,
      perLevel: 3,
    }),
  ),
  n(
    "ngu-hanh-quy-nhat",
    "Ngũ Hành Quy Nhất",
    "Khai đủ năm linh mạch thì ngũ hành hợp một: mọi sát thương +%.",
    ["kim-linh", "moc-linh", "thuy-linh", "hoa-linh", "tho-linh"],
    5,
    4000,
    { kind: "stat", stat: "might", perLevel: 4 },
    1.8,
  ),
  // Tầng sâu, nhánh thủ
  n("kim-cang-than", "Kim Cang Thân", "Thủ +.", ["bat-diet"], 10, 1200, {
    kind: "stat",
    stat: "def",
    perLevel: 2,
  }),
  n(
    "cuong-khi",
    "Hộ Thể Cương Khí",
    "Cương khí đỡ trọn một đòn, cấp càng cao tụ lại càng nhanh.",
    ["kim-cang-than"],
    5,
    4000,
    { kind: "ward", base: 60, perLevel: 8 },
    1.8,
  ),
  n("duoc-the", "Dược Thể", "Nhặt đan trong trận hồi thêm %.", ["anh-bo"], 5, 1000, {
    kind: "healPct",
    perLevel: 10,
  }),
  n("truong-sinh-the", "Trường Sinh Thể", "Sinh lực +%.", ["duoc-the"], 10, 1500, {
    kind: "stat",
    stat: "hpPct",
    perLevel: 2,
  }),
  // Tầng sâu, nhánh cơ duyên
  n("tu-bao", "Tụ Bảo", "Linh thạch sau trận +%.", ["thien-menh"], 10, 1000, {
    kind: "stonesPct",
    perLevel: 4,
  }),
  n("dao-co", "Đạo Cơ", "Tu vi sau trận +%.", ["cam-thuat"], 10, 1200, {
    kind: "expPct",
    perLevel: 3,
  }),
  n("ngo-dao-tam", "Ngộ Đạo Tâm", "Ngộ đạo sau trận +%.", ["cam-thuat"], 10, 1200, {
    kind: "insightPct",
    perLevel: 5,
  }),
  n(
    "linh-dien",
    "Linh Điền",
    "Mỗi trận sống từ 3 phút hái thêm 1 thảo dược.",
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
    ["dao-co"],
    3,
    5000,
    { kind: "startPicks", perLevel: 1 },
    2.5,
  ),
  n("thien-nhan", "Thiên Nhãn", "Mỗi lần lên cấp thêm 1 lựa chọn.", ["ngo-dao-tam"], 1, 20000, {
    kind: "choices",
    perLevel: 1,
  }),
  // Nhánh rồng
  n("long-khi", "Long Khí", "Công +.", ["linh-mach-goc"], 10, 300, {
    kind: "stat",
    stat: "atk",
    perLevel: 1,
  }),
  n("long-lan", "Long Lân", "Thủ +.", ["long-khi"], 10, 400, {
    kind: "stat",
    stat: "def",
    perLevel: 1,
  }),
  n("long-trao", "Long Trảo", "Bạo kích +%.", ["long-lan"], 5, 800, {
    kind: "stat",
    stat: "crit",
    perLevel: 1,
  }),
  n("long-hanh", "Long Hành", "Tốc độ di chuyển +%.", ["long-lan"], 5, 600, {
    kind: "stat",
    stat: "spd",
    perLevel: 1,
  }),
  n("long-huyet", "Long Huyết", "Hút máu +%.", ["long-hanh"], 5, 1200, {
    kind: "stat",
    stat: "lifesteal",
    perLevel: 0.3,
  }),
  n("long-tuc", "Long Tức", "Diện tích +%.", ["long-huyet"], 5, 1500, {
    kind: "stat",
    stat: "area",
    perLevel: 3,
  }),
  n("long-nha", "Long Nha", "Bạo thương +%.", ["long-tuc"], 10, 1200, {
    kind: "stat",
    stat: "critDmg",
    perLevel: 4,
  }),
  n("long-ngam", "Long Ngâm", "Giảm hồi chiêu %.", ["long-tuc"], 5, 2000, {
    kind: "stat",
    stat: "cooldown",
    perLevel: 1,
  }),
  n(
    "long-chau",
    "Long Châu",
    "Sát thương +%.",
    ["long-nha"],
    5,
    3000,
    { kind: "stat", stat: "might", perLevel: 3 },
    1.8,
  ),
  // Đạo quả: bốn nút chung nhóm, chỉ chọn một. Tẩy tủy để đổi. Phải đi hết cả hình mới tới được.
  ...(
    [
      [
        "sat-dao",
        "Đạo Quả: Sát",
        "Lấy công làm thủ: sát thương +25%, sinh lực −15%.",
        ["ngu-hanh-quy-nhat"],
        [
          { stat: "might", value: 25 },
          { stat: "hpPct", value: -15 },
        ],
      ],
      [
        "ho-dao",
        "Đạo Quả: Hộ",
        "Vững như núi: sinh lực +30%, hồi 2 sinh lực mỗi giây, sát thương −10%.",
        ["cuong-khi", "truong-sinh-the"],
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
        ["tien-thien", "linh-dien"],
        [
          { stat: "luck", value: 25 },
          { stat: "growth", value: 20 },
          { stat: "might", value: -10 },
        ],
      ],
      [
        "long-dao",
        "Đạo Quả: Long",
        "Rồng bay chín tầng trời: sát thương +15%, tốc độ +10%, sinh lực −10%.",
        ["long-ngam", "long-chau"],
        [
          { stat: "might", value: 15 },
          { stat: "spd", value: 10 },
          { stat: "hpPct", value: -10 },
        ],
      ],
    ] as const
  ).map(([id, name, desc, from, stats]) => ({
    ...n(id, name, desc, [...from], 1, 25000, {
      kind: "stats" as const,
      stats: stats.map((s) => ({ ...s })),
    }),
    exclusive: "dao-qua",
  })),
];

export const META_NODES: readonly MetaNode[] = NODES.map((node) => {
  const anyOf = SHORTCUTS.flatMap(([a, b]) => (a === node.id ? [b] : b === node.id ? [a] : []));
  return anyOf.length > 0 ? { ...node, anyOf } : node;
});
