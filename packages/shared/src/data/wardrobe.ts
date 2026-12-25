import type { ProcAct, TechniqueProc } from "./schema.ts";
import { DIFFICULTIES } from "./difficulties.ts";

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
 * Ngoại trang của một tu sĩ: pháp y chỉ đổi hình; vũ khí truyền thuyết đổi hình và có một chiêu tự
 * phát trong trận, nằm ở ô riêng nên không thay trang bị đang mặc.
 */
export interface Outfit {
  readonly id: string;
  readonly characterId: string;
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
    /** Hệ của chiêu là hệ của tu sĩ. */
    readonly proc: TechniqueProc;
  };
  readonly phantoms: readonly [Phantom, ...Phantom[]];
}

export const WARDROBE_RULES = {
  /** Đại cảnh giới tu sĩ phải đạt thì pháp y của tu sĩ đó mới mở. Hào quang mở theo tu sĩ cao nhất. */
  robeRealm: "ket-dan",
  /** Mở rồi thì xong ngần này thử thách Đạo tâm của chính tu sĩ đó mới nhận được pháp y. */
  robeDaoTam: 3,
  /** Từ đại cảnh giới này boss mới rơi mảnh vũ khí truyền thuyết của tu sĩ đang đánh. */
  weaponRealm: "nguyen-anh",
  /** Số mảnh để đúc. */
  weaponShards: 60,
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
const strike = (count: number, radius: number, damage: number): ProcAct => ({
  do: "strike",
  count,
  radius,
  damage,
  slowPct: 0,
});

export const OUTFITS: readonly Outfit[] = [
  {
    id: "tinh-ha",
    characterId: "kiem-tu",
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
    phantoms: [{ id: "kim-o", name: "Kim Ô", from: "tam-ma" }],
  },
  {
    id: "long-tuong",
    characterId: "the-tu",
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
    phantoms: [{ id: "kim-quyen", name: "Kim Quyền", from: "tam-ma" }],
  },
  {
    id: "tu-tieu",
    characterId: "loi-tu",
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
    phantoms: [{ id: "loi-co", name: "Lôi Cổ", from: "tam-ma" }],
  },
  {
    id: "thien-thu",
    characterId: "phu-tu",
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
    phantoms: [{ id: "dai-phu", name: "Đại Phù", from: "tam-ma" }],
  },
  {
    id: "thai-cuc",
    characterId: "tran-tu",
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
      proc: legend("hex-sigil", {
        do: "pool",
        radius: 150,
        damage: 11,
        sec: 5,
        slowPct: 0,
        pull: 60,
      }),
    },
    phantoms: [{ id: "bat-quai", name: "Bát Quái", from: "tam-ma" }],
  },
  {
    id: "bach-thao",
    characterId: "dan-tu",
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
      proc: legend("poison-cloud", {
        do: "pool",
        radius: 140,
        damage: 4,
        sec: 5,
        slowPct: 30,
        pull: 0,
      }),
    },
    phantoms: [{ id: "than-dinh", name: "Thần Đỉnh", from: "tam-ma" }],
  },
  {
    id: "cuu-vi",
    characterId: "ngu-thu-su",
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
    phantoms: [{ id: "cuu-vi-ho", name: "Cửu Vĩ Hồ", from: "tam-ma" }],
  },
  {
    id: "kim-than",
    characterId: "phat-tu",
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
    phantoms: [{ id: "thien-thu", name: "Thiên Thủ", from: "tam-ma" }],
  },
  {
    id: "huyet-ma",
    characterId: "ma-tu",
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
    phantoms: [{ id: "xich-nguyet", name: "Xích Nguyệt", from: "tam-ma" }],
  },
];

/** Việc phải làm để nhận một hào quang, sau khi hào quang đã mở. */
export type AuraNeed =
  | { readonly kind: "daoTam"; readonly count: number }
  | { readonly kind: "tower"; readonly floor: number }
  /** Phá đảo giới này từ bậc độ khó `from` trở lên. */
  | { readonly kind: "zone"; readonly zoneId: string; readonly from: string }
  | { readonly kind: "buy"; readonly spiritStones: number };

/** Hào quang dùng chung cho mọi tu sĩ, chỉ để ngắm. */
export interface Aura {
  readonly id: string;
  readonly name: string;
  /** Hiệu ứng lặp trong FX_MANIFEST. */
  readonly fx: string;
  readonly need: AuraNeed;
  /** Vẽ sau lưng tu sĩ hay đè lên trước. */
  readonly behind: boolean;
}

export const AURAS: readonly Aura[] = [
  {
    id: "phap-tran",
    name: "Pháp trận",
    fx: "rune-circle",
    need: { kind: "daoTam", count: 15 },
    behind: true,
  },
  {
    id: "u-minh",
    name: "U minh",
    fx: "shadow-flames",
    need: { kind: "tower", floor: 50 },
    behind: true,
  },
  {
    id: "tuyet-vu",
    name: "Tuyết vũ",
    fx: "blizzard-vortex",
    need: { kind: "zone", zoneId: "han-bang-coc", from: "tuyet-dia" },
    behind: true,
  },
  {
    id: "loi-quang",
    name: "Lôi quang",
    fx: "electrified",
    need: { kind: "buy", spiritStones: 80_000 },
    behind: false,
  },
  {
    id: "linh-diep",
    name: "Linh điệp",
    fx: "butterfly",
    need: { kind: "buy", spiritStones: 60_000 },
    behind: false,
  },
];

export const outfitOf = (characterId: string): Outfit | undefined =>
  OUTFITS.find((o) => o.characterId === characterId);
export const legendaryById = (id: string): Outfit["weapon"] | undefined =>
  OUTFITS.find((o) => o.weapon.id === id)?.weapon;
export const phantomById = (id: string): Phantom | undefined =>
  OUTFITS.flatMap((o) => o.phantoms).find((p) => p.id === id);
export const auraById = (id: string): Aura | undefined => AURAS.find((a) => a.id === id);
