import type { CurrencyCode } from "../contracts/common.ts";
import { REALMS } from "./realms.ts";

/**
 * Số liệu tích lũy mà thành tựu đo. Server tính lại từ dữ liệu sẵn có (trận, nhật ký, túi đồ),
 * nên hồ sơ cũ được tính cả những gì đã làm trước khi có thành tựu. Trận Tự tạo không tính.
 */
export const ACHIEVEMENT_METRICS = [
  "wins",
  "zonesCleared",
  "heartDemonsCleared",
  "towerFloor",
  "endlessMinutes",
  "dailies",
  "kills",
  "elites",
  "bosses",
  "bestLevel",
  "realm",
  "daoTam",
  "characters",
  "meridians",
  "metaLevels",
  "techniques",
  "techniqueLayer",
  "itemTier",
  "enhance",
  "salvaged",
  "crafts",
] as const;
export type AchievementMetric = (typeof ACHIEVEMENT_METRICS)[number];
export type AchievementStats = Readonly<Record<AchievementMetric, number>>;

export type AchievementReward = Partial<Record<CurrencyCode, number>>;

export interface AchievementTier {
  readonly goal: number;
  /** Mô tả riêng của bậc; bỏ trống thì lấy `desc` của thành tựu, thay {n} bằng mốc. */
  readonly desc?: string;
  readonly reward: AchievementReward;
}

export interface Achievement {
  /** Lưu trong achievement_claims: không đổi sau khi phát hành. */
  readonly id: string;
  readonly group: AchievementGroup;
  readonly name: string;
  readonly desc: string;
  /** Icon 16×16 trong SMALL_SHEET. */
  readonly icon: string;
  readonly metric: AchievementMetric;
  /** Mốc tăng dần, nhận lần lượt. Chỉ được thêm bậc vào cuối. */
  readonly tiers: readonly AchievementTier[];
}

export const ACHIEVEMENT_GROUPS = [
  { id: "chinh-chien", name: "Chinh chiến" },
  { id: "tu-hanh", name: "Tu hành" },
  { id: "bao-vat", name: "Bảo vật" },
] as const;
export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number]["id"];

/** Linh thạch, ngộ đạo, tinh thiết. */
const r = (stones: number, insight = 0, iron = 0): AchievementReward => ({
  ...(stones ? { "linh-thach": stones } : {}),
  ...(insight ? { "ngo-dao": insight } : {}),
  ...(iron ? { "tinh-thiet": iron } : {}),
});
const t = (goal: number, reward: AchievementReward, desc?: string): AchievementTier => ({
  goal,
  reward,
  ...(desc ? { desc } : {}),
});

/** Bậc đầu của đại cảnh giới, ví dụ Trúc Cơ là 9. */
const realmStart = (major: string): number => REALMS.find((x) => x.major === major)?.level ?? 0;
const realmTier = (major: string, name: string, reward: AchievementReward) =>
  t(realmStart(major), reward, `Đột phá tới ${name}.`);

/**
 * Thành tựu chung cho cả hồ sơ (Đạo tâm là thử thách riêng từng tu sĩ). Thưởng chỉ là tài
 * nguyên, không cộng chỉ số. Một trận thắng cho chừng 900 linh thạch và 6 ngộ đạo.
 */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: "bach-thang",
    group: "chinh-chien",
    name: "Bách Chiến Bách Thắng",
    desc: "Thắng {n} trận.",
    icon: "stat-atk",
    metric: "wins",
    tiers: [t(1, r(300)), t(10, r(800, 10)), t(30, r(1500, 20)), t(100, r(3000, 40))],
  },
  {
    id: "cuu-gioi",
    group: "chinh-chien",
    name: "Du Lịch Cửu Giới",
    desc: "Phá đảo {n} giới ở Lịch luyện.",
    icon: "stat-spd",
    metric: "zonesCleared",
    tiers: [
      t(1, r(300, 5)),
      t(3, r(800, 15)),
      t(6, r(1500, 30)),
      t(9, r(3000, 60)),
      t(15, r(6000, 120)),
      t(18, r(8000, 150)),
      t(20, r(10_000, 180)),
    ],
  },
  {
    id: "tram-tam-ma",
    group: "chinh-chien",
    name: "Trảm Tâm Ma",
    desc: "Phá đảo {n} giới ở chế độ Tâm ma.",
    icon: "stat-might",
    metric: "heartDemonsCleared",
    tiers: [t(1, r(600, 10)), t(4, r(1500, 30)), t(9, r(3000, 60))],
  },
  {
    id: "dang-thap",
    group: "chinh-chien",
    name: "Đăng Đỉnh Thông Thiên",
    desc: "Vượt tầng {n} Thông Thiên Tháp.",
    icon: "stat-def",
    metric: "towerFloor",
    tiers: [
      t(5, r(300)),
      t(10, r(600, 10)),
      t(30, r(1500, 25)),
      t(60, r(2500, 40)),
      t(90, r(4000, 60)),
      t(120, r(6000, 90)),
      t(180, r(8000, 120)),
      t(200, r(10_000, 150)),
    ],
  },
  {
    id: "nghich-thien",
    group: "chinh-chien",
    name: "Nghịch Thiên",
    desc: "Sống {n} phút trong Thiên kiếp vô tận.",
    icon: "stat-duration",
    metric: "endlessMinutes",
    tiers: [t(10, r(500, 5)), t(20, r(1200, 15)), t(30, r(2500, 30))],
  },
  {
    id: "can-tu",
    group: "chinh-chien",
    name: "Cần Tu Bất Xuyết",
    desc: "Hoàn thành Thử thách ngày trong {n} ngày.",
    icon: "stat-growth",
    metric: "dailies",
    tiers: [t(1, r(300, 5)), t(7, r(1000, 20)), t(30, r(2500, 50))],
  },
  {
    id: "tru-yeu",
    group: "chinh-chien",
    name: "Trừ Yêu Vệ Đạo",
    desc: "Diệt {n} yêu thú.",
    icon: "stat-crit",
    metric: "kills",
    tiers: [
      t(1_000, r(200)),
      t(10_000, r(500)),
      t(50_000, r(1200)),
      t(200_000, r(2500)),
      t(500_000, r(4000)),
    ],
  },
  {
    id: "tinh-anh",
    group: "chinh-chien",
    name: "Liệp Sát Tinh Anh",
    desc: "Hạ {n} tinh anh.",
    icon: "stat-critDmg",
    metric: "elites",
    tiers: [t(10, r(300, 0, 20)), t(50, r(800, 0, 60)), t(200, r(2000, 0, 150))],
  },
  {
    id: "do-long",
    group: "chinh-chien",
    name: "Đồ Long",
    desc: "Hạ {n} boss.",
    icon: "stat-hp",
    metric: "bosses",
    tiers: [t(1, r(200, 0, 20)), t(20, r(1000, 0, 80)), t(80, r(2500, 0, 200))],
  },
  {
    id: "thong-huyen",
    group: "chinh-chien",
    name: "Linh Khí Quán Đỉnh",
    desc: "Đạt cấp {n} trong một trận.",
    icon: "stat-magnet",
    metric: "bestLevel",
    tiers: [t(20, r(200)), t(40, r(600, 10)), t(60, r(1500, 20))],
  },
  {
    id: "canh-gioi",
    group: "tu-hanh",
    name: "Nghịch Thiên Cải Mệnh",
    desc: "Đột phá cảnh giới.",
    icon: "tu-vi",
    metric: "realm",
    tiers: [
      realmTier("truc-co", "Trúc Cơ", r(500, 10)),
      realmTier("ket-dan", "Kết Đan", r(800, 15)),
      realmTier("nguyen-anh", "Nguyên Anh", r(1200, 20)),
      realmTier("hoa-than", "Hóa Thần", r(1600, 25)),
      realmTier("luyen-hu", "Luyện Hư", r(2000, 30)),
      realmTier("hop-the", "Hợp Thể", r(2500, 40)),
      realmTier("dai-thua", "Đại Thừa", r(3000, 50)),
      realmTier("do-kiep", "Độ Kiếp", r(4000, 60)),
    ],
  },
  {
    id: "dao-tam",
    group: "tu-hanh",
    name: "Đạo Tâm Kiên Định",
    desc: "Hoàn thành {n} thử thách Đạo tâm.",
    icon: "ngo-dao",
    metric: "daoTam",
    tiers: [t(3, r(300)), t(15, r(1200)), t(30, r(2500)), t(50, r(5000))],
  },
  {
    id: "dong-dao",
    group: "tu-hanh",
    name: "Đồng Đạo Tương Phùng",
    desc: "Có {n} tu sĩ nhập môn.",
    icon: "stat-luck",
    metric: "characters",
    tiers: [t(5, r(500, 10)), t(7, r(1000, 20)), t(10, r(2500, 40))],
  },
  {
    id: "kinh-mach",
    group: "tu-hanh",
    name: "Đả Thông Kinh Mạch",
    desc: "Mở {n} huyệt, tính chung mọi tu sĩ.",
    icon: "stat-regen",
    metric: "meridians",
    tiers: [t(5, r(300)), t(25, r(1000)), t(80, r(2500))],
  },
  {
    id: "linh-mach",
    group: "tu-hanh",
    name: "Khai Mở Linh Mạch",
    desc: "Nâng tổng cộng {n} cấp Linh mạch.",
    icon: "linh-thach",
    metric: "metaLevels",
    tiers: [t(5, r(0, 10)), t(30, r(0, 25)), t(80, r(0, 50))],
  },
  {
    id: "cong-phap",
    group: "tu-hanh",
    name: "Bác Lãm Quần Thư",
    desc: "Học {n} công pháp.",
    icon: "stat-cooldown",
    metric: "techniques",
    tiers: [t(3, r(300, 10)), t(10, r(1000, 25)), t(25, r(2500, 60))],
  },
  {
    id: "dai-thanh",
    group: "tu-hanh",
    name: "Lô Hỏa Thuần Thanh",
    desc: "Tu luyện một công pháp tới tầng {n}.",
    icon: "stat-area",
    metric: "techniqueLayer",
    tiers: [t(3, r(300)), t(6, r(1000)), t(9, r(2500))],
  },
  {
    id: "ky-bao",
    group: "bao-vat",
    name: "Kỳ Trân Dị Bảo",
    desc: "Nhặt trang bị hiếm.",
    icon: "stat-luck",
    metric: "itemTier",
    tiers: [
      t(3, r(200, 0, 20), "Nhặt được trang bị Huyền phẩm."),
      t(4, r(500, 0, 50), "Nhặt được trang bị Địa phẩm."),
      t(5, r(1000, 0, 100), "Nhặt được trang bị Thiên phẩm."),
      t(6, r(2000, 0, 200), "Nhặt được trang bị Tiên phẩm."),
      t(7, r(4000, 0, 400), "Nhặt được trang bị Thần phẩm."),
    ],
  },
  {
    id: "luyen-khi",
    group: "bao-vat",
    name: "Thiên Chùy Bách Luyện",
    desc: "Cường hóa một món tới +{n}.",
    icon: "stat-def",
    metric: "enhance",
    tiers: [
      t(5, r(300, 0, 20)),
      t(10, r(800, 0, 60)),
      t(15, r(2000, 0, 150)),
      t(20, r(4000, 0, 300)),
    ],
  },
  {
    id: "phan-giai",
    group: "bao-vat",
    name: "Hóa Bảo Vi Thiết",
    desc: "Phân giải {n} món trang bị.",
    icon: "tinh-thiet",
    metric: "salvaged",
    tiers: [t(10, r(200, 0, 20)), t(100, r(800, 0, 80)), t(500, r(2000, 0, 200))],
  },
  {
    id: "dan-dao",
    group: "bao-vat",
    name: "Đan Đạo Tông Sư",
    desc: "Luyện {n} lò đan.",
    icon: "he-hoa",
    metric: "crafts",
    tiers: [t(5, r(300)), t(30, r(1000, 10)), t(100, r(2500, 30))],
  },
];
