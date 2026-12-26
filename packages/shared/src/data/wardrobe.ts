import type { ProcAct, TechniqueProc } from "./schema.ts";
import { DIFFICULTIES } from "./difficulties.ts";

/** Đợt ngoại trang: đợt sau mở ở cảnh giới cao hơn và khó nhận hơn. */
export type OutfitTier = 1 | 2;

/**
 * Pháp tướng hiện sau lưng khi mặc đủ pháp y và vũ khí của bộ. Có đủ hai món thì mở; nhận được khi mặc
 * đủ bộ hạ WARDROBE_RULES.phantomBosses boss từ bậc độ khó `from` trở lên.
 */
export interface Phantom {
  readonly id: string;
  readonly name: string;
  readonly from: string;
}

/**
 * Một bộ ngoại trang của một tu sĩ: pháp y chỉ đổi hình; vũ khí truyền thuyết đổi hình và có một chiêu tự
 * phát trong trận, nằm ở ô riêng nên không thay trang bị đang mặc.
 */
export interface Outfit {
  readonly id: string;
  readonly characterId: string;
  readonly tier: OutfitTier;
  readonly name: string;
  /** `id` lưu trong characters.wardrobe: không đổi sau khi phát hành. */
  readonly robe: { readonly id: string; readonly name: string; readonly desc: string };
  readonly weapon: {
    readonly id: string;
    readonly name: string;
    /** Tên ngắn cho ô nhỏ. */
    readonly short: string;
    /** Thần thông khởi đầu đổi sang màu này khi hiện vũ khí. */
    readonly tint: number;
    readonly look: string;
    /** Mảnh chỉ rơi ở giới này; bỏ trống là giới nào cũng rơi. */
    readonly huntZone?: string;
    /** Hệ của chiêu là hệ của tu sĩ. */
    readonly proc: TechniqueProc;
  };
  readonly phantoms: readonly [Phantom, ...Phantom[]];
}

export const OUTFIT_TIERS = {
  1: {
    /** Đại cảnh giới tu sĩ phải đạt thì pháp y của tu sĩ đó mới mở. */
    robeRealm: "ket-dan",
    /** Mở rồi thì xong ngần này thử thách Đạo tâm của chính tu sĩ đó mới nhận được pháp y. */
    robeDaoTam: 3,
    /** Từ đại cảnh giới này boss mới rơi mảnh vũ khí truyền thuyết của tu sĩ đang đánh. */
    weaponRealm: "nguyen-anh",
    /** Số mảnh để đúc. */
    weaponShards: 60,
    /** Bậc độ khó thấp nhất rơi mảnh. */
    shardsFrom: "tam-ma",
  },
  2: {
    robeRealm: "hoa-than",
    robeDaoTam: 5,
    weaponRealm: "luyen-hu",
    weaponShards: 80,
    shardsFrom: "tuyet-dia",
  },
} as const satisfies Record<OutfitTier, object>;

export const WARDROBE_RULES = {
  /** Mảnh mỗi lần hạ boss, theo thứ tự DIFFICULTIES. Lịch luyện không rơi. */
  shardsByDifficulty: [3, 4, 5, 6],
  /** Cứ lên ngần này cấp giới thì thêm một mảnh. */
  tiersPerExtraShard: 3,
  /** Số boss phải hạ khi mặc đủ bộ để nhận một pháp tướng. */
  phantomBosses: 10,
} as const;

if (WARDROBE_RULES.shardsByDifficulty.length !== DIFFICULTIES.length)
  throw new Error("shardsByDifficulty phải đủ mọi bậc độ khó");

const every = { on: "every", sec: 8 } as const;
const legend = (fx: string, ...acts: ProcAct[]): TechniqueProc => ({ when: every, acts, fx });
const blast = (radius: number, damage: number, stunSec = 0): ProcAct => ({
  do: "blast",
  radius,
  damage,
  slowPct: 0,
  stunSec,
});
const strike = (count: number, radius: number, damage: number, slowPct = 0): ProcAct => ({
  do: "strike",
  count,
  radius,
  damage,
  slowPct,
});
const pool = (radius: number, damage: number, slowPct = 0, pull = 0): ProcAct => ({
  do: "pool",
  radius,
  damage,
  sec: 5,
  slowPct,
  pull,
});

export const OUTFITS: readonly Outfit[] = [
  {
    id: "tinh-ha",
    characterId: "kiem-tu",
    tier: 1,
    name: "Tinh Hà",
    robe: {
      id: "tinh-ha-kiem-bao",
      name: "Tinh Hà Kiếm Bào",
      desc: "Áo chàm dệt sao trời, ngân quan, áo choàng ngân hà.",
    },
    weapon: {
      id: "tram-tinh-kiem",
      name: "Trảm Tinh Kiếm",
      short: "Trảm Tinh",
      tint: 0x9fc4ff,
      look: "Phi kiếm đổi sang màu tinh quang.",
      proc: legend("kiem-tran", strike(8, 60, 22)),
    },
    phantoms: [
      { id: "tinh-long", name: "Tinh Long", from: "tam-ma" },
      { id: "kiem-luan", name: "Kiếm Luân", from: "thien-phat" },
    ],
  },
  {
    id: "kim-o",
    characterId: "hoa-phap-tu",
    tier: 1,
    name: "Kim Ô",
    robe: {
      id: "kim-o-diem-bao",
      name: "Kim Ô Diễm Bào",
      desc: "Áo đen viền kim, mũ phượng, áo choàng lông lửa.",
    },
    weapon: {
      id: "phan-thien-truong",
      name: "Phần Thiên Trượng",
      short: "Phần Thiên",
      tint: 0xffd860,
      look: "Cầu lửa đổi sang màu kim diễm.",
      proc: legend("fire-burst", { do: "rush", count: 2, length: 260, radius: 50, damage: 19 }),
    },
    phantoms: [
      { id: "kim-o", name: "Kim Ô", from: "tam-ma" },
      { id: "phu-tang", name: "Phù Tang", from: "thien-phat" },
    ],
  },
  {
    id: "long-tuong",
    characterId: "the-tu",
    tier: 1,
    name: "Long Tượng",
    robe: {
      id: "long-tuong-chien-giap",
      name: "Long Tượng Chiến Giáp",
      desc: "Giáp vai đầu rồng, kim văn trên ngực, khăn chiến đỏ.",
    },
    weapon: {
      id: "long-tuong-quyen-sao",
      name: "Long Tượng Quyền Sáo",
      short: "Kim Quyền",
      tint: 0xffd36a,
      look: "Quyền phong đổi sang màu kim.",
      proc: legend("earth-stomp", blast(210, 26, 1.2)),
    },
    phantoms: [
      { id: "kim-quyen", name: "Kim Quyền", from: "tam-ma" },
      { id: "bach-tuong", name: "Bạch Tượng", from: "thien-phat" },
    ],
  },
  {
    id: "tu-tieu",
    characterId: "loi-tu",
    tier: 1,
    name: "Tử Tiêu",
    robe: {
      id: "tu-tieu-loi-bao",
      name: "Tử Tiêu Lôi Bào",
      desc: "Áo tím chạy vân sét, mũ sừng vàng.",
    },
    weapon: {
      id: "kinh-loi-kich",
      name: "Kinh Lôi Kích",
      short: "Kinh Lôi",
      tint: 0xffe27a,
      look: "Sét đổi sang màu kim quang.",
      proc: legend("lightning-strike", strike(9, 50, 6)),
    },
    phantoms: [
      { id: "loi-co", name: "Lôi Cổ", from: "tam-ma" },
      { id: "loi-ung", name: "Lôi Ưng", from: "thien-phat" },
    ],
  },
  {
    id: "thien-thu",
    characterId: "phu-tu",
    tier: 1,
    name: "Thiên Thư",
    robe: {
      id: "thien-thu-phan-bao",
      name: "Thiên Thư Phán Bào",
      desc: "Áo trắng son đỏ, mũ phán quan, đai treo linh phù.",
    },
    weapon: {
      id: "phan-quan-but",
      name: "Phán Quan Bút",
      short: "Phán Quan",
      tint: 0xff9a8a,
      look: "Phù ném ra viền son đỏ.",
      proc: legend("big-explosion", strike(1, 140, 17)),
    },
    phantoms: [
      { id: "dai-phu", name: "Đại Phù", from: "tam-ma" },
      { id: "vo-tu-thu", name: "Vô Tự Thư", from: "thien-phat" },
    ],
  },
  {
    id: "thai-cuc",
    characterId: "tran-tu",
    tier: 1,
    name: "Thái Cực",
    robe: {
      id: "thai-cuc-dao-bao",
      name: "Thái Cực Đạo Bào",
      desc: "Nửa đen nửa trắng, thái cực trước ngực.",
    },
    weapon: {
      id: "ha-do-ban",
      name: "Hà Đồ Bàn",
      short: "Hà Đồ",
      tint: 0x9ff0d0,
      look: "Trận dưới chân đổi sang màu ngọc.",
      proc: legend("hex-sigil", pool(150, 11, 0, 60)),
    },
    phantoms: [
      { id: "bat-quai", name: "Bát Quái", from: "tam-ma" },
      { id: "song-ngu", name: "Song Ngư", from: "thien-phat" },
    ],
  },
  {
    id: "bach-thao",
    characterId: "dan-tu",
    tier: 1,
    name: "Bách Thảo",
    robe: {
      id: "bach-thao-linh-bao",
      name: "Bách Thảo Linh Bào",
      desc: "Vòng hoa, vai lá, áo choàng lá xanh.",
    },
    weapon: {
      id: "thanh-de-ho-lo",
      name: "Thanh Đế Hồ Lô",
      short: "Thanh Đế",
      tint: 0x9af0b8,
      look: "Vùng độc đổi sang màu ngọc lục.",
      proc: legend("poison-cloud", pool(140, 4, 30)),
    },
    phantoms: [
      { id: "than-dinh", name: "Thần Đỉnh", from: "tam-ma" },
      { id: "linh-chi", name: "Linh Chi", from: "thien-phat" },
    ],
  },
  {
    id: "cuu-vi",
    characterId: "ngu-thu-su",
    tier: 1,
    name: "Cửu Vĩ",
    robe: {
      id: "cuu-vi-linh-cuu",
      name: "Cửu Vĩ Linh Cừu",
      desc: "Sừng hươu, lông hồ ly trắng, áo choàng đuôi cáo.",
    },
    weapon: {
      id: "van-thu-cot-mau",
      name: "Vạn Thú Cốt Mâu",
      short: "Cốt Mâu",
      tint: 0xffc6e4,
      look: "Linh thú triệu hồi ánh màu hồ linh.",
      proc: legend("claw-swipe", { do: "rush", count: 7, length: 200, radius: 32, damage: 60 }),
    },
    phantoms: [
      { id: "cuu-vi-ho", name: "Cửu Vĩ Hồ", from: "tam-ma" },
      { id: "than-loc", name: "Thần Lộc", from: "thien-phat" },
    ],
  },
  {
    id: "kim-than",
    characterId: "phat-tu",
    tier: 1,
    name: "Kim Thân",
    robe: {
      id: "kim-than-ca-sa",
      name: "Kim Thân Cà Sa",
      desc: "Mũ tỳ lư, cà sa trắng vàng, vòng sáng sau đầu.",
    },
    weapon: {
      id: "cuu-hoan-tich-truong",
      name: "Cửu Hoàn Tích Trượng",
      short: "Cửu Hoàn",
      tint: 0xfff2c0,
      look: "Hào quang đổi sang màu bạch kim.",
      proc: legend("holy-pillar", blast(210, 34), { do: "shove", radius: 210, distance: 70 }),
    },
    phantoms: [
      { id: "thien-thu", name: "Thiên Thủ", from: "tam-ma" },
      { id: "kim-chung", name: "Kim Chung", from: "thien-phat" },
    ],
  },
  {
    id: "huyet-ma",
    characterId: "ma-tu",
    tier: 1,
    name: "Huyết Ma",
    robe: {
      id: "huyet-ma-bao",
      name: "Huyết Ma Bào",
      desc: "Sừng xương, giáp gai, áo choàng máu rách.",
    },
    weapon: {
      id: "huyet-nguyet-liem",
      name: "Huyết Nguyệt Liêm",
      short: "Liêm Đao",
      tint: 0xff7a8a,
      look: "Vuốt máu đổi sang màu huyết nguyệt.",
      proc: legend("scythe-reap", blast(200, 16)),
    },
    phantoms: [
      { id: "xich-nguyet", name: "Xích Nguyệt", from: "tam-ma" },
      { id: "huyet-nhan", name: "Huyết Nhãn", from: "thien-phat" },
    ],
  },
  {
    id: "bach-hac",
    characterId: "kiem-tu",
    tier: 2,
    name: "Bạch Hạc",
    robe: {
      id: "bach-hac-vu-y",
      name: "Bạch Hạc Vũ Y",
      desc: "Áo lông hạc trắng viền son, chót tay và gấu áo đen.",
    },
    weapon: {
      id: "hac-minh-kiem",
      name: "Hạc Minh Kiếm",
      short: "Hạc Minh",
      tint: 0xffd0c8,
      look: "Phi kiếm ánh trắng hồng.",
      huntZone: "van-kiem-trung",
      proc: legend("sword-slash", { do: "rush", count: 3, length: 300, radius: 45, damage: 32 }),
    },
    phantoms: [{ id: "tien-hac", name: "Tiên Hạc", from: "thien-phat" }],
  },
  {
    id: "luu-ly",
    characterId: "hoa-phap-tu",
    tier: 2,
    name: "Lưu Ly",
    robe: {
      id: "luu-ly-diem-bao",
      name: "Lưu Ly Diễm Bào",
      desc: "Áo chàm, tóc bạc, áo choàng lửa xanh.",
    },
    weapon: {
      id: "luu-ly-dang",
      name: "Lưu Ly Đăng",
      short: "Lưu Ly",
      tint: 0x8ff4ff,
      look: "Cầu lửa đổi sang màu lưu ly.",
      huntZone: "phan-thien-co-tran",
      proc: legend("spirit-flame", pool(130, 9)),
    },
    phantoms: [{ id: "hoa-lien", name: "Hỏa Liên", from: "thien-phat" }],
  },
  {
    id: "huyen-vu",
    characterId: "the-tu",
    tier: 2,
    name: "Huyền Vũ",
    robe: {
      id: "huyen-vu-trong-giap",
      name: "Huyền Vũ Trọng Giáp",
      desc: "Giáp mai rùa xanh, ngọc quan vàng.",
    },
    weapon: {
      id: "huyen-vu-thuan",
      name: "Huyền Vũ Thuẫn",
      short: "Huyền Vũ",
      tint: 0x8fe8c8,
      look: "Quyền phong đổi sang màu ngọc bích.",
      huntZone: "thai-co-sa-mac",
      proc: legend("divine-shield", { do: "shield", pct: 12, sec: 5 }, blast(190, 38), {
        do: "shove",
        radius: 190,
        distance: 60,
      }),
    },
    phantoms: [{ id: "quy-xa", name: "Quy Xà", from: "thien-phat" }],
  },
  {
    id: "thanh-loi",
    characterId: "loi-tu",
    tier: 2,
    name: "Thanh Lôi",
    robe: {
      id: "thanh-loi-chien-bao",
      name: "Thanh Lôi Chiến Bào",
      desc: "Áo lam sẫm chạy vân sét, tóc dựng ánh lam.",
    },
    weapon: {
      id: "loi-cong-chuy",
      name: "Lôi Công Chùy",
      short: "Lôi Công",
      tint: 0x8ff0ff,
      look: "Sét đổi sang màu thanh lôi.",
      huntZone: "thien-kiep-dai",
      proc: legend("thunderclap", blast(220, 70, 1)),
    },
    phantoms: [{ id: "loi-ky-lan", name: "Lôi Kỳ Lân", from: "thien-phat" }],
  },
  {
    id: "mac-van",
    characterId: "phu-tu",
    tier: 2,
    name: "Mặc Vân",
    robe: {
      id: "mac-van-dao-bao",
      name: "Mặc Vân Đạo Bào",
      desc: "Áo trắng loang mực, áo choàng tranh thủy mặc.",
    },
    weapon: {
      id: "son-ha-quyen",
      name: "Sơn Hà Quyển",
      short: "Sơn Hà",
      tint: 0xd8dcec,
      look: "Phù ném ra ánh mực bạc.",
      huntZone: "thien-co-thanh",
      proc: legend("shadow-tendrils", pool(150, 9, 45)),
    },
    phantoms: [{ id: "mac-long", name: "Mặc Long", from: "thien-phat" }],
  },
  {
    id: "cuu-cung",
    characterId: "tran-tu",
    tier: 2,
    name: "Cửu Cung",
    robe: {
      id: "cuu-cung-tinh-bao",
      name: "Cửu Cung Tinh Bào",
      desc: "Áo tím điểm sao, mũ miện rủ châu.",
    },
    weapon: {
      id: "cuu-cung-ky",
      name: "Cửu Cung Kỳ",
      short: "Cửu Cung",
      tint: 0xc8b0ff,
      look: "Trận dưới chân đổi sang màu tím.",
      huntZone: "hu-khong-loan-luu",
      proc: legend("star-fall", strike(9, 60, 14, 35)),
    },
    phantoms: [{ id: "cuu-tinh-thap", name: "Cửu Tinh Tháp", from: "thien-phat" }],
  },
  {
    id: "kim-thiem",
    characterId: "dan-tu",
    tier: 2,
    name: "Kim Thiềm",
    robe: {
      id: "kim-thiem-bao-y",
      name: "Kim Thiềm Bảo Y",
      desc: "Áo cam đính đồng tiền, trâm mắt cóc.",
    },
    weapon: {
      id: "can-khon-dinh",
      name: "Càn Khôn Đỉnh",
      short: "Càn Khôn",
      tint: 0xffe08a,
      look: "Vùng độc đổi sang màu hoàng kim.",
      huntZone: "quy-khu-tham-uyen",
      proc: legend("healing-bloom", { do: "heal", pct: 3 }, { do: "might", pct: 35, sec: 4 }),
    },
    phantoms: [{ id: "kim-thiem", name: "Kim Thiềm", from: "thien-phat" }],
  },
  {
    id: "thuong-lang",
    characterId: "ngu-thu-su",
    tier: 2,
    name: "Thương Lang",
    robe: {
      id: "thuong-lang-chien-cuu",
      name: "Thương Lang Chiến Cừu",
      desc: "Mũ đầu sói, vai lông xám, áo choàng lông.",
    },
    weapon: {
      id: "khieu-nguyet-dich",
      name: "Khiếu Nguyệt Địch",
      short: "Khiếu Nguyệt",
      tint: 0xa8d8ff,
      look: "Linh thú triệu hồi ánh màu trăng.",
      huntZone: "thai-hu-me-lam",
      proc: legend("rage", { do: "might", pct: 40, sec: 4 }, { do: "haste", pct: 25, sec: 4 }),
    },
    phantoms: [{ id: "thien-lang", name: "Thiên Lang", from: "thien-phat" }],
  },
  {
    id: "minh-vuong",
    characterId: "phat-tu",
    tier: 2,
    name: "Minh Vương",
    robe: {
      id: "minh-vuong-phap-y",
      name: "Minh Vương Pháp Y",
      desc: "Áo lam giáp vàng, mũ lửa, áo choàng hỏa diễm.",
    },
    weapon: {
      id: "hang-ma-xu",
      name: "Hàng Ma Xử",
      short: "Hàng Ma",
      tint: 0xffc070,
      look: "Hào quang đổi sang màu lửa vàng.",
      huntZone: "thien-quang-dien",
      proc: legend("smite", strike(3, 120, 22)),
    },
    phantoms: [{ id: "minh-vuong", name: "Minh Vương", from: "thien-phat" }],
  },
  {
    id: "bach-cot",
    characterId: "ma-tu",
    tier: 2,
    name: "Bạch Cốt",
    robe: {
      id: "bach-cot-ma-bao",
      name: "Bạch Cốt Ma Bào",
      desc: "Giáp xương sườn, mũ sọ sừng, áo choàng tím rách.",
    },
    weapon: {
      id: "van-cot-phien",
      name: "Vạn Cốt Phiên",
      short: "Vạn Cốt",
      tint: 0xa8ffb0,
      look: "Vuốt máu đổi sang màu lân hỏa.",
      huntZone: "cuu-u-minh-phu",
      proc: legend("grasping-hands", pool(150, 8, 0, 70)),
    },
    phantoms: [{ id: "cot-ma", name: "Cốt Ma", from: "thien-phat" }],
  },
];

/** Đồ dùng chung cho mọi tu sĩ, chỉ để ngắm: hào quang quanh người, cánh sau lưng, vệt chân. */
export type CosmeticKind = "aura" | "wing" | "trail";

export const COSMETIC_NAMES: Readonly<Record<CosmeticKind, string>> = {
  aura: "hào quang",
  wing: "cánh",
  trail: "vệt chân",
};

/** Đại cảnh giới một tu sĩ bất kỳ phải đạt thì loại đó mới mở. */
export const COSMETIC_REALMS: Readonly<Record<CosmeticKind, string>> = {
  aura: "ket-dan",
  wing: "nguyen-anh",
  trail: "ket-dan",
};

/** Việc phải làm để nhận một món dùng chung, sau khi món đó đã mở. */
export type CosmeticNeed =
  | { readonly kind: "daoTam"; readonly count: number }
  | { readonly kind: "tower"; readonly floor: number }
  /** Phá đảo giới này từ bậc độ khó `from` trở lên. */
  | { readonly kind: "zone"; readonly zoneId: string; readonly from: string }
  | { readonly kind: "buy"; readonly spiritStones: number };

interface Shared {
  /** Lưu trong players.auras: không trùng giữa ba loại, không đổi sau khi phát hành. */
  readonly id: string;
  readonly name: string;
  readonly need: CosmeticNeed;
}
export interface Aura extends Shared {
  readonly kind: "aura";
  /** Hiệu ứng lặp trong FX_MANIFEST. */
  readonly fx: string;
  /** Vẽ sau lưng tu sĩ hay đè lên trước. */
  readonly behind: boolean;
}
/** Hình ở `art/tu-ve/ngoai-trang/canh/<mã>.png`. */
export interface Wing extends Shared {
  readonly kind: "wing";
}
/** Hình ở `art/tu-ve/ngoai-trang/vet-chan/<mã>.png`. */
export interface Trail extends Shared {
  readonly kind: "trail";
}
export type Cosmetic = Aura | Wing | Trail;

const daoTam = (count: number): CosmeticNeed => ({ kind: "daoTam", count });
const tower = (floor: number): CosmeticNeed => ({ kind: "tower", floor });
const cleared = (zoneId: string): CosmeticNeed => ({ kind: "zone", zoneId, from: "tuyet-dia" });
const buy = (spiritStones: number): CosmeticNeed => ({ kind: "buy", spiritStones });

const aura = (id: string, name: string, fx: string, need: CosmeticNeed, behind: boolean): Aura => ({
  kind: "aura",
  id,
  name,
  fx,
  need,
  behind,
});
const wing = (id: string, name: string, need: CosmeticNeed): Wing => ({
  kind: "wing",
  id,
  name,
  need,
});
const trail = (id: string, name: string, need: CosmeticNeed): Trail => ({
  kind: "trail",
  id,
  name,
  need,
});

export const AURAS: readonly Aura[] = [
  aura("phap-tran", "Pháp trận", "rune-circle", daoTam(15), true),
  aura("u-minh", "U minh", "shadow-flames", tower(50), true),
  aura("tuyet-vu", "Tuyết vũ", "blizzard-vortex", cleared("han-bang-coc"), true),
  aura("loi-quang", "Lôi quang", "electrified", buy(80_000), false),
  aura("linh-diep", "Linh điệp", "butterfly", buy(60_000), false),
  aura("phat-quang", "Phật quang", "halo", daoTam(40), true),
  aura("nhat-thuc", "Nhật thực", "eclipse", tower(80), true),
  aura("linh-hoa", "Linh hỏa", "necro-skulls", cleared("cuu-u-minh-phu"), true),
  aura("van-vu", "Vân vũ", "storm-cloud", buy(80_000), true),
  aura("linh-ngu", "Linh ngư", "fish-school", buy(100_000), false),
];
export const WINGS: readonly Wing[] = [
  wing("hac-vu", "Hạc Vũ", buy(120_000)),
  wing("phuong-duc", "Phượng Dực", cleared("phan-thien-co-tran")),
  wing("loi-duc", "Lôi Dực", cleared("thien-kiep-dai")),
  wing("cot-duc", "Cốt Dực", tower(70)),
];
export const TRAILS: readonly Trail[] = [
  trail("sinh-lien", "Sinh Liên", daoTam(25)),
  trail("mac-ngan", "Mặc Ngân", buy(50_000)),
  trail("hoa-an", "Hỏa Ấn", cleared("hoa-diem-son")),
  trail("tinh-tran", "Tinh Trần", tower(40)),
  trail("bang-tich", "Băng Tích", buy(50_000)),
];
export const COSMETICS: readonly Cosmetic[] = [...AURAS, ...WINGS, ...TRAILS];

export const cosmeticsOf = (kind: CosmeticKind): readonly Cosmetic[] =>
  COSMETICS.filter((c) => c.kind === kind);

/** Các bộ của một tu sĩ, bộ dễ mở đứng trước. */
export const outfitsOf = (characterId: string): readonly Outfit[] =>
  OUTFITS.filter((o) => o.characterId === characterId);
/** Bộ chứa pháp y, vũ khí hoặc pháp tướng này. */
export const outfitWith = (itemId: string | null): Outfit | undefined =>
  OUTFITS.find(
    (o) =>
      o.robe.id === itemId || o.weapon.id === itemId || o.phantoms.some((p) => p.id === itemId),
  );
export const legendaryById = (id: string): Outfit["weapon"] | undefined =>
  OUTFITS.find((o) => o.weapon.id === id)?.weapon;
export const phantomById = (id: string): Phantom | undefined =>
  OUTFITS.flatMap((o) => o.phantoms).find((p) => p.id === id);
export const cosmeticById = (id: string): Cosmetic | undefined =>
  COSMETICS.find((c) => c.id === id);
export const auraById = (id: string): Aura | undefined => AURAS.find((a) => a.id === id);
