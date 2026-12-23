import type { Affix, GearSlot, GearStat, GearTemplate, GodTalent } from "./schema.ts";

/** Tên nhóm và chỉ số chính của từng nhóm (bảng mục 1.5). */
export const GEAR_SLOTS: readonly { id: GearSlot; name: string; main: readonly GearStat[] }[] = [
  { id: "weapon", name: "Vũ khí", main: ["atk"] },
  { id: "head", name: "Đạo quan", main: ["hp"] },
  { id: "body", name: "Đạo bào", main: ["def", "hp"] },
  { id: "hands", name: "Hộ thủ", main: ["atk", "crit"] },
  { id: "belt", name: "Yêu đai", main: ["hp", "def"] },
  { id: "feet", name: "Hài", main: ["spd"] },
  { id: "jade", name: "Ngọc bội", main: ["dodge", "luck"] },
  { id: "ring", name: "Giới chỉ", main: ["critDmg"] },
  { id: "necklace", name: "Hạng liên", main: ["hpPct"] },
  // Pháp bảo không có chỉ số chính: một thần thông riêng và chỉ số ngẫu nhiên.
  { id: "artifact", name: "Pháp bảo", main: [] },
];

/** Tên hiển thị và đơn vị của chỉ số trang bị. */
export const GEAR_STAT_INFO: Readonly<Record<GearStat, { name: string; pct: boolean }>> = {
  atk: { name: "Công", pct: false },
  hp: { name: "Sinh lực", pct: false },
  def: { name: "Thủ", pct: false },
  spd: { name: "Tốc", pct: true },
  crit: { name: "Bạo kích", pct: true },
  critDmg: { name: "Bạo thương", pct: true },
  dodge: { name: "Né", pct: true },
  luck: { name: "Cơ duyên", pct: false },
  hpPct: { name: "Sinh lực", pct: true },
  lifesteal: { name: "Hút máu", pct: true },
  might: { name: "Sát thương", pct: true },
  area: { name: "Diện tích", pct: true },
  cooldown: { name: "Giảm hồi chiêu", pct: true },
  amount: { name: "Số đạn", pct: false },
  magnet: { name: "Tầm hút", pct: true },
  regen: { name: "Hồi sinh lực/giây", pct: false },
  growth: { name: "Linh khí nhận", pct: true },
  duration: { name: "Thời lượng", pct: true },
};

const t = (
  id: string,
  slot: GearSlot,
  name: string,
  desc: string,
  main: [GearStat, number][],
  skill?: string,
): GearTemplate => ({
  id,
  slot,
  name,
  desc,
  main: main.map(([stat, value]) => ({ stat, value })),
  ...(skill ? { skill } : {}),
});

/** Mẫu trang bị: mỗi nhóm 3 mẫu, cùng chỉ số chính nhưng nặng nhẹ khác nhau. */
export const GEAR_TEMPLATES: readonly GearTemplate[] = [
  t("thiet-kiem", "weapon", "Thiết Kiếm", "Kiếm sắt rèn ở chân núi, nặng tay mà bền.", [
    ["atk", 6],
  ]),
  t("thanh-phong-dao", "weapon", "Thanh Phong Đao", "Đao mỏng như lá, chém ra có gió.", [
    ["atk", 7],
  ]),
  t("bich-thuy-phien", "weapon", "Bích Thủy Phiến", "Quạt ngọc, mỗi cái phẩy như sóng.", [
    ["atk", 5.5],
  ]),

  t("thanh-van-quan", "head", "Thanh Vân Quan", "Mũ đạo sĩ thêu mây xanh.", [["hp", 20]]),
  t("tu-kim-quan", "head", "Tử Kim Quan", "Kim quan tím, giữ thần trí an định.", [["hp", 24]]),
  t("bach-ngoc-tram", "head", "Bạch Ngọc Trâm", "Trâm ngọc cài tóc, nhẹ như không.", [["hp", 18]]),

  t("hac-van-bao", "body", "Hắc Vân Bào", "Đạo bào đen dệt tơ tằm núi.", [
    ["def", 3],
    ["hp", 12],
  ]),
  t("ngu-sac-y", "body", "Ngũ Sắc Y", "Áo năm màu ứng ngũ hành.", [
    ["def", 2.5],
    ["hp", 15],
  ]),
  t("thiet-giap-bao", "body", "Thiết Giáp Bào", "Bào lót vảy sắt, chậm mà chắc.", [
    ["def", 4],
    ["hp", 9],
  ]),

  t("ho-trao-thu", "hands", "Hổ Trảo Thủ", "Găng da hổ, móng sắc như vuốt.", [
    ["atk", 3],
    ["crit", 2],
  ]),
  t("thanh-dang-thu", "hands", "Thanh Đằng Thủ", "Găng đan bằng dây leo linh mộc.", [
    ["atk", 2.5],
    ["crit", 2.5],
  ]),
  t("thiet-quyen-sao", "hands", "Thiết Quyền Sáo", "Bao tay sắt của võ tu.", [
    ["atk", 3.5],
    ["crit", 1.5],
  ]),

  t("tu-linh-dai", "belt", "Tụ Linh Đái", "Đai gom linh khí quanh đan điền.", [
    ["hp", 14],
    ["def", 2],
  ]),
  t("ho-than-dai", "belt", "Hộ Thân Đai", "Đai khắc phù hộ thân.", [
    ["hp", 10],
    ["def", 3],
  ]),
  t("ngoc-khau-dai", "belt", "Ngọc Khấu Đai", "Đai bạc khóa ngọc.", [
    ["hp", 16],
    ["def", 1.5],
  ]),

  t("truy-phong-ngoa", "feet", "Truy Phong Ngoa", "Giày đuổi gió, chân không chạm cỏ.", [
    ["spd", 4],
  ]),
  t("dap-van-hai", "feet", "Đạp Vân Hài", "Giày đạp mây của tiên nhân.", [["spd", 3.5]]),
  t("thao-hai", "feet", "Thảo Hài", "Giày cỏ của tán tu, nhẹ mà bền.", [["spd", 3]]),

  t("am-duong-boi", "jade", "Âm Dương Bội", "Ngọc bội hai nửa trắng đen.", [
    ["dodge", 1.5],
    ["luck", 2],
  ]),
  t("phuc-loc-boi", "jade", "Phúc Lộc Bội", "Ngọc bội khắc chữ phúc, hay gặp may.", [
    ["dodge", 1],
    ["luck", 3],
  ]),
  t("linh-xa-boi", "jade", "Linh Xà Bội", "Ngọc hình rắn, né đòn như xà.", [
    ["dodge", 2],
    ["luck", 1],
  ]),

  t("huyet-ngoc-gioi", "ring", "Huyết Ngọc Giới", "Nhẫn ngọc đỏ, uống máu kẻ địch.", [
    ["critDmg", 8],
  ]),
  t("thiet-ban-chi", "ring", "Thiết Ban Chỉ", "Nhẫn sắt của cung thủ.", [["critDmg", 7]]),
  t("long-van-gioi", "ring", "Long Văn Giới", "Nhẫn chạm rồng, đòn hiểm thêm hiểm.", [
    ["critDmg", 9],
  ]),

  t("ho-tam-kinh", "necklace", "Hộ Tâm Kính", "Gương đồng che tim.", [["hpPct", 4]]),
  t("bo-de-chau", "necklace", "Bồ Đề Châu", "Chuỗi hạt bồ đề, tĩnh tâm dưỡng khí.", [
    ["hpPct", 3.5],
  ]),
  t("lang-nha-lien", "necklace", "Lang Nha Liên", "Chuỗi nanh sói của thợ săn yêu thú.", [
    ["hpPct", 4.5],
  ]),

  t(
    "phi-kiem-hap",
    "artifact",
    "Phi Kiếm Hạp",
    "Hộp kiếm, mở ra là phi kiếm tự bay.",
    [],
    "ngu-kiem",
  ),
  t(
    "loi-cong-an",
    "artifact",
    "Lôi Công Ấn",
    "Ấn sét, giơ lên là trời đổ lôi.",
    [],
    "chuong-tam-loi",
  ),
  t("hong-lo", "artifact", "Hồng Lô", "Lò lửa nhỏ, phun cầu lửa không ngớt.", [], "hoa-cau"),
];

const a = (
  id: string,
  name: string,
  stat: GearStat,
  min: number,
  max: number,
  weight: number,
  extra: Partial<Pick<Affix, "slots" | "flat">> = {},
): Affix => ({ id, name, stat, min, max, weight, ...extra });

/** Bảng affix (mục 1.5): rút theo trọng số, không trùng chỉ số trên một món. */
export const AFFIXES: readonly Affix[] = [
  a("cuong-luc", "Cường lực", "atk", 1, 3, 10),
  a("truong-tho", "Trường thọ", "hp", 5, 12, 10),
  a("kien-co", "Kiên cố", "def", 0.5, 2, 8),
  a("khinh-than", "Khinh thân", "spd", 1, 3, 6),
  a("sat-y", "Sát ý", "crit", 1, 3, 7),
  a("tan-khoc", "Tàn khốc", "critDmg", 3, 8, 6),
  a("linh-xao", "Linh xảo", "dodge", 0.5, 1.5, 5),
  a("phuc-duyen", "Phúc duyên", "luck", 1, 3, 5),
  a("sinh-co", "Sinh cơ", "hpPct", 1, 3, 6),
  a("hap-huyet", "Hấp huyết", "lifesteal", 0.5, 1.5, 3, {
    slots: ["weapon", "ring", "hands", "artifact"],
  }),
  a("ba-dao", "Bá đạo", "might", 2, 5, 6),
  a("quang-dai", "Quảng đại", "area", 2, 6, 5),
  a("cap-toc", "Cấp tốc", "cooldown", 1, 3, 4),
  a("phan-anh", "Phân ảnh", "amount", 1, 1, 1, {
    slots: ["weapon", "artifact", "hands"],
    flat: true,
  }),
  a("hap-linh", "Hấp linh", "magnet", 5, 15, 6),
  a("hoi-xuan", "Hồi xuân", "regen", 0.1, 0.3, 4),
  a("ngo-tinh", "Ngộ tính", "growth", 2, 5, 4),
  a("truong-cuu", "Trường cửu", "duration", 3, 8, 4),
];

/** Thiên phú Thần phẩm. */
export const GOD_TALENTS: readonly GodTalent[] = [
  {
    id: "nhat-kich-tat-sat",
    name: "Nhất kích tất sát",
    desc: "Đòn đầu mỗi trận chắc chắn bạo kích.",
    effect: { kind: "firstHitCrit" },
  },
  {
    id: "boi-thuy-nhat-chien",
    name: "Bối thủy nhất chiến",
    desc: "Dưới 30% sinh lực thì sát thương +30%.",
    effect: { kind: "lowHpMight", below: 0.3, value: 30 },
  },
  {
    id: "niet-ban",
    name: "Niết bàn",
    desc: "Mỗi trận được hồi sinh một lần với 50% sinh lực.",
    effect: { kind: "revive", hpPct: 50 },
    slots: ["body", "necklace", "artifact"],
  },
  {
    id: "thon-phe",
    name: "Thôn phệ",
    desc: "Cứ diệt 50 yêu thú thì hồi 10 sinh lực.",
    effect: { kind: "healPerKills", every: 50, value: 10 },
  },
  {
    id: "van-phap-quy-nhat",
    name: "Vạn pháp quy nhất",
    desc: "Số đạn mọi thần thông +1.",
    effect: { kind: "stat", stat: "amount", value: 1 },
    slots: ["weapon", "artifact"],
  },
  {
    id: "than-hanh-bach-bien",
    name: "Thần hành bách biến",
    desc: "Tốc độ di chuyển +15%.",
    effect: { kind: "stat", stat: "spd", value: 15 },
    slots: ["feet", "jade"],
  },
];
