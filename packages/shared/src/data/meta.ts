import type { MetaNode } from "./schema.ts";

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
): MetaNode => ({ id, name, desc, x, y, requires, maxLevel, cost: { base, growth }, effect });

/** 22 nút Linh mạch. Gốc ở giữa (x 0), ba nhánh: công (trái), thủ (giữa), cơ duyên (phải). */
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
];
