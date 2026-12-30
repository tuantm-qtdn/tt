/**
 * Sức gốc của boss và tinh anh. Mọi boss nhân BOSS_BASE, rồi nhân thêm phần riêng theo đặc tính;
 * tinh anh tăng ít hơn. Chỉ nhân các chỉ số có sẵn, không thêm đòn mới.
 */
export interface BossScale {
  readonly hp: number;
  /** Sát thương chạm và mọi đòn đánh. */
  readonly damage: number;
  readonly speed: number;
  readonly def: number;
  /** Nhân riêng sát thương đòn đặc trưng và tuyệt chiêu. */
  readonly special: number;
  /** Nhân thời gian nghỉ giữa hai đòn; nhỏ hơn là đánh dồn hơn. */
  readonly cooldown: number;
  /** Nhân tầm đòn nện và vòng nổ quanh mình. */
  readonly radius: number;
  /** Nhân số yêu thú gọi ra. */
  readonly summon: number;
}

const BOSS_BASE: BossScale = {
  hp: 1.5,
  damage: 1.5,
  speed: 1.1,
  def: 1.2,
  special: 1,
  cooldown: 1,
  radius: 1,
  summon: 1,
};

/** Phần riêng, nhân thêm trên BOSS_BASE. */
const BOSS_TRAITS: Readonly<Record<string, Partial<BossScale>>> = {
  "thanh-van-lao-thu": { summon: 1.25 }, // cây già gọi nhiều yêu mộc
  "doc-long": { special: 1.2 }, // độc phun đau hơn
  "xich-diem-ma-vuong": { speed: 1.1, special: 1.1 }, // hay lao tới
  "bang-long": { def: 1.25, radius: 1.1 }, // vảy băng dày, hơi lạnh lan rộng
  "minh-tuong": { damage: 1.1, summon: 1.5 }, // tướng dẫn quân
  "huyet-hai-ma-vien": { hp: 1.1, speed: 1.1 }, // khỏe và nhảy nhanh
  "thiet-long": { def: 1.6 }, // thân sắt
  "loi-long": { cooldown: 0.85 }, // sét đánh dồn
  "cot-long": { hp: 1.1, summon: 1.25 }, // xương cốt, gọi hồn
  "u-minh-quy-hau": { speed: 1.15, cooldown: 0.9 }, // thoắt ẩn thoắt hiện
  "vu-giao": { speed: 1.15, radius: 1.1 }, // trườn nhanh trong sương
  "phuong-hoang": { radius: 1.15, special: 1.1 }, // lửa lan rộng
  "kim-long": { def: 1.25, special: 1.2 }, // vảy vàng, thiên lôi nặng
  "nhan-su": { hp: 1.2, damage: 1.1 }, // to lớn, nặng đòn
  "luc-duc-quang-ton": { speed: 1.1, special: 1.15 }, // sáu cánh, đòn quang nặng
  "ngan-long": { def: 1.4, cooldown: 0.9 }, // thân thủy ngân cứng, đánh dồn
  "quy-khu-hai-ma": { hp: 1.2, radius: 1.15 }, // thân to, xúc tu dài
  "hon-don-ma-than": { hp: 1.1, special: 1.1, cooldown: 0.9 }, // mạnh đều
  "cau-mang": { speed: 1.15, special: 1.1 }, // thân chim, lướt nhanh
  "khai-minh-thu": { hp: 1.15, damage: 1.1, def: 1.15 }, // chín đầu, thân dày, boss cuối
};

export function bossScale(id: string): BossScale {
  const own = BOSS_TRAITS[id];
  if (!own) throw new RangeError(`boss ${id} chưa có đặc tính`);
  const out = { ...BOSS_BASE };
  for (const k of Object.keys(out) as (keyof BossScale)[]) out[k] *= own[k] ?? 1;
  return out;
}

export const ELITE_SCALE = { hp: 1.25, damage: 1.25, speed: 1.05, def: 1.1 } as const;

type Stats = { hp: number; damage: number; def: number; speed: number };

/** Nhân bốn chỉ số gốc, làm tròn. */
export const boosted = <T extends Stats>(m: T, k: Stats): T => ({
  ...m,
  hp: Math.round(m.hp * k.hp),
  damage: Math.round(m.damage * k.damage),
  def: Math.round(m.def * k.def),
  speed: Math.round(m.speed * k.speed),
});
