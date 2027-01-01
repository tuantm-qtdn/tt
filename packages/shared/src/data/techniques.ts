import { PROC_ART_TECHNIQUES } from "./proc-arts.ts";
import { ATTACK_ART_TECHNIQUES } from "./attack-arts.ts";
import type { ElementId, Technique, TechniqueGrade, TechniqueKind } from "./schema.ts";

/** Luật công pháp (mục 1.6). */
export const TECHNIQUE_RULES = {
  maxLayer: 9,
  /** Hiệu quả mỗi tầng trên tầng 1. */
  layerBonus: 0.12,
  /** Cùng hệ với linh căn. */
  sameElementBonus: 0.2,
  slots: {
    "tam-phap": 1,
    "cong-kich": 3,
    "than-phap": 1,
    "ho-the": 1,
    "bi-thuat": 2,
  } satisfies Record<TechniqueKind, number>,
  /**
   * Bốn mốc thành thục. Công pháp chủ tu (công kích lắp đầu tiên) cho sẵn thần thông của nó ở cấp
   * bằng số thứ tự mốc.
   */
  stages: [
    { fromLayer: 1, name: "Nhập môn" },
    { fromLayer: 4, name: "Tiểu thành" },
    { fromLayer: 7, name: "Đại thành" },
    { fromLayer: 9, name: "Viên mãn" },
  ],
  mastery: {
    /** Điểm để lên tầng L+1: round(base × growth^(L-1) × (1 + perTier × (bậc phẩm − 1))). */
    base: 400,
    growth: 1.5,
    perTier: 0.25,
    /** Mỗi công pháp đang lắp nhận sau trận. */
    perMinute: 10,
    victory: 50,
    /** Một Ngộ đạo bù được ngần này điểm. */
    perInsight: 10,
  },
  /**
   * Trọng số khi rút lựa chọn lên cấp: thần thông phụ tu, chiêu pháp bảo chưa nhận, thần thông
   * cùng hệ tâm pháp.
   */
  offerWeight: { support: 2, relic: 4, favored: 2 },
  /** Bí thuật `passive`: cấp bị động lúc vào trận theo tầng (tầng 1..9). */
  passiveLevelByLayer: [1, 1, 2, 2, 3, 3, 4, 4, 5],
} as const;

export const TECHNIQUE_KINDS: readonly { id: TechniqueKind; name: string; desc: string }[] = [
  {
    id: "tam-phap",
    name: "Tâm pháp",
    desc: "Tăng tu vi nhận sau trận và chỉ số gốc; lên cấp dễ gặp thần thông cùng hệ.",
  },
  {
    id: "cong-kich",
    name: "Công kích",
    desc: "Tăng sát thương cùng hệ. Chiêu chính có sẵn thần thông từ đầu trận, chiêu phụ thì dễ gặp thần thông đó khi lên cấp.",
  },
  { id: "than-phap", name: "Thân pháp", desc: "Tăng tốc độ và né." },
  { id: "ho-the", name: "Hộ thể", desc: "Tăng sinh lực và thủ." },
  { id: "bi-thuat", name: "Bí thuật", desc: "Bị động có sẵn từ đầu mỗi trận." },
];

/**
 * Bốn mức mạnh vốn có của công pháp, khác với bảy phẩm của bí tịch. `weight` quyết định bí tịch rơi
 * dễ hay khó; mở khóa ở giới nào thì xem TECHNIQUES_BY_ZONE.
 */
export const TECHNIQUE_GRADES: readonly {
  id: TechniqueGrade;
  name: string;
  color: string;
  weight: number;
}[] = [
  { id: "yeu", name: "Yếu", color: "#9CA3AF", weight: 10 },
  { id: "thuong", name: "Bình thường", color: "#60A5FA", weight: 10 },
  { id: "manh", name: "Mạnh", color: "#EF4444", weight: 5 },
  { id: "cuc", name: "Rất mạnh", color: "#FACC15", weight: 2 },
];

/** Bí tịch mở ở chính giới đang đi dễ rơi gấp ngần này so với quyển của giới trước. */
export const SCROLL_LOCAL_WEIGHT = 3;

const tam = (
  id: string,
  element: ElementId,
  name: string,
  desc: string,
  stats: Technique["stats"],
) =>
  ({
    id,
    grade: "thuong",
    kind: "tam-phap",
    element,
    name,
    desc,
    stats,
    expPct: 5,
  }) satisfies Technique;
const cong = (
  id: string,
  element: ElementId,
  name: string,
  desc: string,
  skill: string,
  stats: Technique["stats"] = {},
  grade: TechniqueGrade = "thuong",
) =>
  ({
    id,
    grade,
    kind: "cong-kich",
    element,
    name,
    desc,
    stats,
    elementDamage: 8,
    skill,
  }) satisfies Technique;
const than = (
  id: string,
  element: ElementId,
  name: string,
  desc: string,
  stats: Technique["stats"],
) => ({ id, grade: "thuong", kind: "than-phap", element, name, desc, stats }) satisfies Technique;
const ho = (
  id: string,
  element: ElementId,
  name: string,
  desc: string,
  stats: Technique["stats"],
) => ({ id, grade: "thuong", kind: "ho-the", element, name, desc, stats }) satisfies Technique;
const bi = (
  id: string,
  element: ElementId,
  name: string,
  desc: string,
  secret: NonNullable<Technique["secret"]>,
) =>
  ({
    id,
    grade: "thuong",
    kind: "bi-thuat",
    element,
    name,
    desc,
    stats: {},
    secret,
  }) satisfies Technique;

/** Số liệu là mức tầng 1, Phàm phẩm. */
export const TECHNIQUES: readonly Technique[] = [
  // Tâm pháp
  tam("canh-kim-quyet", "kim", "Canh Kim Quyết", "Luyện khí như rèn kim, khí sắc mà bền.", {
    atk: 2,
  }),
  tam("truong-xuan-cong", "moc", "Trường Xuân Công", "Sinh cơ dồi dào như cây xuân.", { hp: 15 }),
  tam("thuong-thuy-kinh", "thuy", "Thượng Thủy Kinh", "Khí vận như nước, tụ mà không tán.", {
    hp: 8,
    atk: 1,
  }),
  tam(
    "ly-hoa-chan-kinh",
    "hoa",
    "Ly Hỏa Chân Kinh",
    "Đốt tạp khí, luyện chân hỏa trong đan điền.",
    {
      atk: 2,
    },
  ),
  tam("hau-tho-quyet", "tho", "Hậu Thổ Quyết", "Căn cơ dày như đất, chậm mà vững.", { hp: 20 }),

  // Công kích
  cong(
    "kim-phong-kiem-quyet",
    "kim",
    "Kim Phong Kiếm Quyết",
    "Kiếm ý như gió thu, cắt kim đoạn ngọc.",
    "canh-kim-kiem-khi",
    { crit: 1 },
    "cuc",
  ),
  cong(
    "van-moc-sinh-sat",
    "moc",
    "Vạn Mộc Sinh Sát",
    "Cây cỏ đều là binh khí.",
    "thanh-moc-truong-xuan",
    {},
    "yeu",
  ),
  cong(
    "huyen-thuy-chan-quyet",
    "thuy",
    "Huyền Thủy Chân Quyết",
    "Nước mềm mà xuyên đá.",
    "huyen-bang-cham",
    {
      critDmg: 4,
    },
  ),
  cong(
    "phan-thien-hoa-dien",
    "hoa",
    "Phần Thiên Hỏa Điển",
    "Lửa thiêu trời, đốt sạch yêu tà.",
    "liet-diem-phan-thien",
    {
      atk: 1,
    },
    "manh",
  ),
  cong(
    "tran-son-an-phap",
    "tho",
    "Trấn Sơn Ấn Pháp",
    "Một ấn rơi xuống, núi cũng phải lún.",
    "hau-tho-tran-son",
  ),

  // Thân pháp
  than("kim-quang-don", "kim", "Kim Quang Độn", "Hóa thành tia sáng vàng, lướt đi chớp mắt.", {
    spd: 4,
  }),
  than("phong-dang-bo", "moc", "Phong Đằng Bộ", "Bước như dây leo theo gió, khó đoán.", {
    spd: 2,
    dodge: 1,
  }),
  than("lang-ba-vi-bo", "thuy", "Lăng Ba Vi Bộ", "Đi trên sóng nước, nhẹ không để dấu.", {
    dodge: 2,
  }),
  than("hoa-van-bo", "hoa", "Hỏa Vân Bộ", "Đạp mây lửa mà đi.", { spd: 3, magnet: 5 }),
  than("dia-hanh-thuat", "tho", "Địa Hành Thuật", "Lặn vào đất mà đi, yêu thú khó bắt.", {
    spd: 2,
    dodge: 1,
  }),

  // Hộ thể
  ho("kim-cang-bat-hoai", "kim", "Kim Cang Bất Hoại", "Thân như kim cang, đao kiếm khó vào.", {
    def: 4,
  }),
  ho("moc-linh-ho-than", "moc", "Mộc Linh Hộ Thân", "Linh mộc che thân, tự lành thương tích.", {
    hp: 15,
    regen: 0.2,
  }),
  ho("thuy-man-thien-ho", "thuy", "Thủy Mạn Thiên Hộ", "Màn nước bao quanh, hóa giải lực đánh.", {
    hp: 10,
    def: 2,
  }),
  ho("xich-diem-giap", "hoa", "Xích Diễm Giáp", "Giáp lửa đốt kẻ đến gần, hút lại sinh khí.", {
    hp: 10,
    lifesteal: 0.5,
  }),
  ho("huyen-vu-chan-than", "tho", "Huyền Vũ Chân Thân", "Lưng như mai rùa, chịu được trời sập.", {
    hp: 20,
    def: 2,
  }),

  // Bí thuật
  bi("bat-diet-kiem-y", "kim", "Bất Diệt Kiếm Ý", "Máu dưới 30% thì sát thương tăng.", {
    kind: "lowHpMight",
    below: 0.3,
    value: 20,
  }),
  bi(
    "khoi-moc-hoi-xuan",
    "moc",
    "Khô Mộc Hồi Xuân",
    "Cây khô gặp xuân: chết một lần rồi sống lại.",
    {
      kind: "revive",
      hpPct: 20,
    },
  ),
  bi(
    "hap-tinh-dai-phap",
    "thuy",
    "Hấp Tinh Đại Pháp",
    "Mỗi 40 yêu thú diệt được thì hồi sinh lực.",
    {
      kind: "healPerKills",
      every: 40,
      value: 5,
    },
  ),
  bi("ly-hoa-kiem-tam", "hoa", "Ly Hỏa Kiếm Tâm", "Vào trận đã có Kiếm Tâm.", {
    kind: "passive",
    passive: "kiem-tam",
  }),
  bi("dai-dia-tu-linh", "tho", "Đại Địa Tụ Linh", "Vào trận đã có Tụ Linh.", {
    kind: "passive",
    passive: "tu-linh",
  }),

  ...ATTACK_ART_TECHNIQUES,
  ...PROC_ART_TECHNIQUES,
];
