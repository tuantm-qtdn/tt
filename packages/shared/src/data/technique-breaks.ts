import { realmLevelOf } from "./realms.ts";
import type { ElementId, GearStat, TechniqueKind, TechniqueProc } from "./schema.ts";

/**
 * Đột phá công pháp: tầng dừng ở 9, mỗi lần đột phá chỉ đổi danh hiệu Viên mãn, mở thanh thuần thục
 * dài hơn và cho sức mạnh mới. Điều kiện lần sau luôn khó hơn lần trước, đủ thì chắc chắn thành công.
 */
export interface TechniqueBreak {
  readonly name: string;
  /** Thanh thuần thục phải đầy trước khi đột phá, tính theo lần thanh của tầng 9 (`growth^8`). */
  readonly masteryMult: number;
  /** Cảnh giới tối thiểu của tu sĩ cao nhất. */
  readonly realmLevel: number;
  readonly insight: number;
  readonly stones: number;
}

export const TECHNIQUE_BREAKS: readonly TechniqueBreak[] = [
  {
    name: "Nhập Vi",
    masteryMult: 1.25,
    realmLevel: realmLevelOf("nguyen-anh", 1),
    insight: 200,
    stones: 10_000,
  },
  {
    name: "Hóa Cảnh",
    masteryMult: 3.75,
    realmLevel: realmLevelOf("luyen-hu", 1),
    insight: 400,
    stones: 40_000,
  },
  {
    name: "Thông Thần",
    masteryMult: 8.75,
    realmLevel: realmLevelOf("dai-thua", 1),
    insight: 1000,
    stones: 120_000,
  },
];

export const TECHNIQUE_BREAK_RULES = {
  /** Mỗi lần đột phá cộng ngần này vào hệ số tầng, gần bằng một tầng thường. */
  bonus: 0.1,
  /** Linh thạch đổi nhánh, nhân với số lần đã đột phá. */
  switchStones: 5000,
} as const;

/** Hai giá trị là mức ở Nhập Vi và mức từ Hóa Cảnh trở đi. */
type Pair = readonly [number, number];

export interface TechniquePath {
  readonly id: "a" | "b";
  readonly name: string;
  readonly desc: string;
  /** Công kích: đổi chính thần thông của quyển. */
  readonly skill?: { readonly wide?: Pair; readonly damagePct?: Pair; readonly bossPct?: Pair };
  /** Loại khác: chỉ số cộng thẳng, không nhân phẩm. */
  readonly stats?: Partial<Record<GearStat, Pair>>;
  readonly expPct?: Pair;
}

/** Chiêu đánh từng con thì diện tích không có ích, nhánh đánh rộng cho thêm số đạn hoặc linh thú. */
export const WIDE_BY_AMOUNT = ["homing", "summon", "chain"] as const;
export const WIDE_AMOUNT: Pair = [1, 2];

export const TECHNIQUE_PATHS: Readonly<
  Record<TechniqueKind, readonly [TechniquePath, TechniquePath]>
> = {
  "cong-kich": [
    { id: "a", name: "Quảng Sát", desc: "Chiêu đánh rộng hơn", skill: { wide: [15, 25] } },
    {
      id: "b",
      name: "Ngưng Sát",
      desc: "Dồn lực, mạnh nhất lên tinh anh và boss",
      skill: { damagePct: [10, 15], bossPct: [20, 35] },
    },
  ],
  "tam-phap": [
    { id: "a", name: "Ngộ Đạo", desc: "Thêm tu vi sau trận", expPct: [10, 18] },
    { id: "b", name: "Tụ Nguyên", desc: "Thêm sát thương", stats: { might: [5, 9] } },
  ],
  "than-phap": [
    { id: "a", name: "Tật Phong", desc: "Chạy nhanh hơn", stats: { spd: [4, 7] } },
    { id: "b", name: "Ảo Ảnh", desc: "Né nhiều hơn", stats: { dodge: [2, 3.5] } },
  ],
  "ho-the": [
    { id: "a", name: "Kim Thân", desc: "Thêm sinh lực", stats: { hpPct: [5, 9] } },
    { id: "b", name: "Hồi Nguyên", desc: "Đánh trúng thì hồi máu", stats: { lifesteal: [0.6, 1] } },
  ],
  "bi-thuat": [
    { id: "a", name: "Sát Ý", desc: "Bạo kích đau hơn", stats: { critDmg: [8, 14] } },
    { id: "b", name: "Hộ Mệnh", desc: "Thêm sinh lực", stats: { hpPct: [4, 7] } },
  ],
};

const every = (sec: number) => ({ on: "every", sec }) as const;
const strike = (count: number, radius: number, damage: number, slowPct = 0) =>
  ({ do: "strike", count, radius, damage, slowPct }) as const;
const blast = (radius: number, damage: number, slowPct = 0, stunSec = 0) =>
  ({ do: "blast", radius, damage, slowPct, stunSec }) as const;

export interface TechniqueUltimate {
  readonly name: string;
  readonly proc: TechniqueProc;
}

/** Tuyệt kỹ của Công kích ở Thông Thần, theo hệ của quyển. */
export const ATTACK_ULTIMATES: Readonly<Record<ElementId, TechniqueUltimate>> = {
  kim: {
    name: "Vạn Kiếm Triều Tông",
    proc: { when: every(12), acts: [strike(5, 55, 2.5)], fx: "holy-smite" },
  },
  moc: {
    name: "Vạn Mộc Phùng Xuân",
    proc: { when: every(14), acts: [blast(120, 2), { do: "heal", pct: 3 }], fx: "root-snare" },
  },
  thuy: {
    name: "Thiên Lý Băng Phong",
    proc: { when: every(12), acts: [blast(140, 2, 50)], fx: "frost-nova" },
  },
  hoa: {
    name: "Cửu Thiên Hỏa Vũ",
    proc: { when: every(12), acts: [strike(3, 85, 3)], fx: "big-explosion" },
  },
  tho: {
    name: "Sơn Băng Địa Liệt",
    proc: { when: every(12), acts: [blast(120, 2.5, 0, 0.8)], fx: "earth-stomp" },
  },
};

/** Tuyệt kỹ bị động của bốn loại còn lại. */
export const PASSIVE_ULTIMATES: Readonly<
  Record<Exclude<TechniqueKind, "cong-kich">, TechniqueUltimate>
> = {
  "tam-phap": {
    name: "Chu Thiên Viên Chuyển",
    proc: {
      when: { on: "levelUp" },
      acts: [{ do: "heal", pct: 5 }, { do: "magnet" }],
      fx: "halo",
    },
  },
  "than-phap": {
    name: "Kim Thiền Thoát Xác",
    proc: {
      when: { on: "low", below: 0.35, sec: 30 },
      acts: [{ do: "dash", distance: 140 }],
      fx: "blink-out",
      fxEnd: "blink-in",
    },
  },
  "ho-the": {
    name: "Bất Phá Kim Thân",
    proc: {
      when: { on: "low", below: 0.5, sec: 30 },
      acts: [{ do: "shield", pct: 10, sec: 8 }],
      fx: "force-field",
    },
  },
  "bi-thuat": {
    name: "Thiên Nhân Hợp Nhất",
    proc: {
      when: { on: "kills", count: 100 },
      acts: [blast(130, 2.5, 0, 0.5)],
      fx: "mana-burst",
    },
  },
};
