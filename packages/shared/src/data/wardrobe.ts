import type { ProcAct, TechniqueProc } from "./schema.ts";

/** Đợt ngoại trang: đợt sau mở ở cảnh giới cao hơn và khó nhận hơn. */
export type OutfitTier = 1 | 2;

/**
 * Pháp tướng hiện sau lưng khi mặc đủ pháp y và vũ khí của bộ. Có đủ hai món thì mở; nhận được khi mặc
 * đủ bộ hạ WARDROBE_RULES.phantomBosses boss ở trận từ bậc `rank` (runRank) trở lên.
 */
export interface Phantom {
  readonly id: string;
  readonly name: string;
  readonly rank: number;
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
    /** Nơi săn: mảnh rơi nhiều gấp WARDROBE_RULES.huntMult ở giới này. */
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
    /** Bậc trận (runRank) thấp nhất rơi mảnh. */
    shardsRank: 6,
  },
  2: {
    robeRealm: "hoa-than",
    robeDaoTam: 4,
    weaponRealm: "luyen-hu",
    weaponShards: 60,
    shardsRank: 11,
  },
} as const satisfies Record<OutfitTier, object>;

export const WARDROBE_RULES = {
  /** Mảnh mỗi boss ở bậc trận thấp nhất rơi mảnh; lên một bậc thêm một mảnh, tới shardsMax. */
  shardsBase: 4,
  shardsMax: 10,
  huntMult: 2,
  /** Số boss phải hạ khi mặc đủ bộ để nhận một pháp tướng. */
  phantomBosses: 5,
} as const;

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
      { id: "tinh-long", name: "Tinh Long", rank: 8 },
      { id: "kiem-luan", name: "Kiếm Luân", rank: 10 },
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
      { id: "kim-o", name: "Kim Ô", rank: 8 },
      { id: "phu-tang", name: "Phù Tang", rank: 10 },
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
      { id: "kim-quyen", name: "Kim Quyền", rank: 8 },
      { id: "bach-tuong", name: "Bạch Tượng", rank: 10 },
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
      { id: "loi-co", name: "Lôi Cổ", rank: 8 },
      { id: "loi-ung", name: "Lôi Ưng", rank: 10 },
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
      { id: "dai-phu", name: "Đại Phù", rank: 8 },
      { id: "vo-tu-thu", name: "Vô Tự Thư", rank: 10 },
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
      { id: "bat-quai", name: "Bát Quái", rank: 8 },
      { id: "song-ngu", name: "Song Ngư", rank: 10 },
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
      { id: "than-dinh", name: "Thần Đỉnh", rank: 8 },
      { id: "linh-chi", name: "Linh Chi", rank: 10 },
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
      { id: "cuu-vi-ho", name: "Cửu Vĩ Hồ", rank: 8 },
      { id: "than-loc", name: "Thần Lộc", rank: 10 },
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
      { id: "thien-thu", name: "Thiên Thủ", rank: 8 },
      { id: "kim-chung", name: "Kim Chung", rank: 10 },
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
      { id: "xich-nguyet", name: "Xích Nguyệt", rank: 8 },
      { id: "huyet-nhan", name: "Huyết Nhãn", rank: 10 },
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
    phantoms: [{ id: "tien-hac", name: "Tiên Hạc", rank: 13 }],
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
    phantoms: [{ id: "hoa-lien", name: "Hỏa Liên", rank: 13 }],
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
    phantoms: [{ id: "quy-xa", name: "Quy Xà", rank: 13 }],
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
    phantoms: [{ id: "loi-ky-lan", name: "Lôi Kỳ Lân", rank: 13 }],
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
    phantoms: [{ id: "mac-long", name: "Mặc Long", rank: 13 }],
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
    phantoms: [{ id: "cuu-tinh-thap", name: "Cửu Tinh Tháp", rank: 13 }],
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
    phantoms: [{ id: "kim-thiem", name: "Kim Thiềm", rank: 13 }],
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
    phantoms: [{ id: "thien-lang", name: "Thiên Lang", rank: 13 }],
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
    phantoms: [{ id: "minh-vuong", name: "Minh Vương", rank: 13 }],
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
    phantoms: [{ id: "cot-ma", name: "Cốt Ma", rank: 13 }],
  },
  {
    id: "thuong-hai",
    characterId: "thuy-tu",
    tier: 1,
    name: "Thương Hải",
    robe: {
      id: "thuong-hai-trieu-bao",
      name: "Thương Hải Triều Bào",
      desc: "Áo xanh biển sâu, quan san hô, áo choàng sóng bạc đầu.",
    },
    weapon: {
      id: "phan-thuy-kich",
      name: "Phân Thủy Kích",
      short: "Phân Thủy",
      tint: 0x7affe0,
      look: "Tên nước đổi sang màu bích hải.",
      proc: legend("geyser", { do: "rush", count: 3, length: 280, radius: 48, damage: 24 }),
    },
    phantoms: [
      { id: "cu-kinh", name: "Cự Kình", rank: 8 },
      { id: "than-chau", name: "Thận Châu", rank: 10 },
    ],
  },
  {
    id: "tuyet-phach",
    characterId: "bang-tu",
    tier: 1,
    name: "Tuyết Phách",
    robe: {
      id: "tuyet-phach-linh-cuu",
      name: "Tuyết Phách Linh Cừu",
      desc: "Áo lam nhạt cổ lông tuyết, trâm băng, áo choàng viền tuyết.",
    },
    weapon: {
      id: "han-tinh-truong",
      name: "Hàn Tinh Trượng",
      short: "Hàn Tinh",
      tint: 0xd8ecff,
      look: "Sen băng đổi sang màu tuyết trắng.",
      proc: legend("frost-nova", blast(210, 26, 1)),
    },
    phantoms: [
      { id: "bang-hoa", name: "Băng Hoa", rank: 8 },
      { id: "tuyet-diep", name: "Tuyết Điệp", rank: 10 },
    ],
  },
  {
    id: "thuy-nguyet",
    characterId: "thuy-tu",
    tier: 2,
    name: "Thủy Nguyệt",
    robe: {
      id: "thuy-nguyet-tien-y",
      name: "Thủy Nguyệt Tiên Y",
      desc: "Áo tím bạc dệt ánh trăng, trâm nguyệt, áo choàng gợn nước.",
    },
    weapon: {
      id: "vong-nguyet-cung",
      name: "Vọng Nguyệt Cung",
      short: "Vọng Nguyệt",
      tint: 0xd0b8ff,
      look: "Tên nước đổi sang màu nguyệt quang.",
      huntZone: "hon-don-hai",
      proc: legend("star-fall", strike(8, 65, 17, 30)),
    },
    phantoms: [{ id: "nguyet-trieu", name: "Nguyệt Triều", rank: 13 }],
  },
  {
    id: "bang-hoang",
    characterId: "bang-tu",
    tier: 2,
    name: "Băng Hoàng",
    robe: {
      id: "bang-hoang-vu-y",
      name: "Băng Hoàng Vũ Y",
      desc: "Áo chàm viền kim, mũ phượng băng, áo choàng lông vũ lam.",
    },
    weapon: {
      id: "bang-hoang-phien",
      name: "Băng Hoàng Phiến",
      short: "Băng Hoàng",
      tint: 0x7ab8ff,
      look: "Sen băng đổi sang màu lam ngọc.",
      huntZone: "loi-vuc",
      proc: legend("blizzard-vortex", pool(150, 9, 45)),
    },
    phantoms: [{ id: "bang-hoang", name: "Băng Hoàng", rank: 13 }],
  },
  {
    id: "khai-thien",
    characterId: "hon-don-tu",
    tier: 1,
    name: "Khai Thiên",
    robe: {
      id: "khai-thien-dao-bao",
      name: "Khai Thiên Đạo Bào",
      desc: "Áo huyền thạch nứt vân tử khí, giáp vai đá, áo choàng tinh vân.",
    },
    weapon: {
      id: "khai-thien-phu",
      name: "Khai Thiên Phủ",
      short: "Khai Thiên",
      tint: 0xffc890,
      look: "Xoáy hỗn độn đổi sang màu khai thiên.",
      proc: legend("khe-khong-gian", { do: "rush", count: 3, length: 290, radius: 50, damage: 26 }),
    },
    phantoms: [
      { id: "hon-don-thu", name: "Hỗn Độn Thú", rank: 8 },
      { id: "hon-don-noan", name: "Hỗn Độn Noãn", rank: 10 },
    ],
  },
  {
    id: "hong-mong",
    characterId: "hon-don-tu",
    tier: 2,
    name: "Hồng Mông",
    robe: {
      id: "hong-mong-dao-y",
      name: "Hồng Mông Đạo Y",
      desc: "Áo trắng ngà viền tử kim, mũ đạo quan, áo choàng hồng mông tử khí.",
    },
    weapon: {
      id: "hon-don-chung",
      name: "Hỗn Độn Chung",
      short: "Hỗn Độn",
      tint: 0xa8ffe0,
      look: "Xoáy hỗn độn đổi sang màu thanh liên.",
      huntZone: "con-luan-thien-mon",
      proc: legend("boss-dap-hon-don", { do: "shield", pct: 10, sec: 5 }, blast(230, 46, 1.2)),
    },
    phantoms: [{ id: "hon-don-thanh-lien", name: "Thanh Liên", rank: 13 }],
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
  aura("thong-thien", "Thông Thiên", "sunburst", tower(200), true),
  aura("linh-ngu", "Linh ngư", "fish-school", buy(100_000), false),
];
export const WINGS: readonly Wing[] = [
  wing("hac-vu", "Hạc Vũ", buy(120_000)),
  wing("phuong-duc", "Phượng Dực", cleared("phan-thien-co-tran")),
  wing("loi-duc", "Lôi Dực", cleared("thien-kiep-dai")),
  wing("cot-duc", "Cốt Dực", tower(70)),
  wing("diep-duc", "Diệp Dực", cleared("kien-moc-than-khu")),
];
export const TRAILS: readonly Trail[] = [
  trail("sinh-lien", "Sinh Liên", daoTam(25)),
  trail("mac-ngan", "Mặc Ngân", buy(50_000)),
  trail("hoa-an", "Hỏa Ấn", cleared("hoa-diem-son")),
  trail("tinh-tran", "Tinh Trần", tower(40)),
  trail("bang-tich", "Băng Tích", buy(50_000)),
  trail("son-an", "Sơn Ấn", cleared("con-luan-thien-mon")),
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
