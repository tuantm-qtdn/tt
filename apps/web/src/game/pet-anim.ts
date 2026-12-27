/**
 * Động tác của linh sủng và linh thú triệu hồi. Hình linh sủng chỉ có một khung mỗi con, nên
 * `pnpm bake:sprites` cắt hình thành đầu, chân, đuôi, cánh (scripts/pet-rig.ts) rồi xoay từng phần
 * theo các thế dưới đây. Linh thú triệu hồi thì vẽ sẵn đủ khung trong art/tu-ve/linh-thu/. Tất cả
 * nằm chung một ảnh, mỗi con một hàng.
 */

/** Phần cơ thể xoay riêng; con nào không có phần đó thì bỏ qua. */
export type PetPart =
  | "head"
  | "tail"
  | "wing"
  | "wing2"
  /** Chân trước, chân sau; 1 ở gần người xem. */
  | "f1"
  | "f2"
  | "h1"
  | "h2";

/** Một thế. Góc theo độ. Hình quay mặt sang trái: góc dương đưa chân ra trước, ngẩng đầu, hạ đuôi. */
export interface PetPose extends Partial<Readonly<Record<PetPart, number>>> {
  /** Cả thân dịch xuống và sang phải. */
  readonly bob?: number;
  readonly push?: number;
  /** Đầu vươn sang phải, thêm vào góc xoay. */
  readonly reach?: number;
  /** Uốn lượn: biên độ pixel và pha (vòng). */
  readonly wave?: readonly [amp: number, phase: number];
}

export type PetAction = "idle" | "run" | "windup" | "strike";
export const PET_ACTIONS: readonly PetAction[] = ["idle", "run", "windup", "strike"];

type Style = Readonly<Record<PetAction, readonly PetPose[]>>;

const cycle = (n: number, at: (turn: number) => PetPose): PetPose[] =>
  Array.from({ length: n }, (_, i) => at(i / n));
const sin = (turn: number) => Math.sin(turn * Math.PI * 2);

/** Thú bốn chân: phi nước đại, hai chân trước và hai chân sau duỗi co ngược nhau. */
const quad = (leg: number, tail: number, wing = 0): Style => ({
  idle: cycle(4, (k) => ({
    bob: k === 0.25 || k === 0.5 ? 1 : 0,
    head: 4 * sin(k),
    tail: tail * sin(k),
    wing: wing * 0.3 * sin(k),
  })),
  run: cycle(6, (k) => ({
    f1: leg * sin(k),
    f2: leg * sin(k - 0.14),
    h1: -leg * sin(k),
    h2: -leg * sin(k - 0.14),
    bob: Math.round(-1.5 * sin(k)),
    head: -7 * sin(k),
    tail: -tail + tail * sin(k + 0.25),
    wing: wing * sin(k),
  })),
  windup: [{ bob: 3, push: 2, head: -8, f1: 18, f2: 10, h1: 14, h2: 8, tail: -tail, wing: -wing }],
  strike: [
    { bob: -2, push: -2, head: 16, f1: 55, f2: 40, h1: -40, h2: -30, tail: tail * 1.4, wing },
    { bob: 1, push: -2, head: -16, f1: 30, f2: 20, h1: -15, h2: -5, tail: 0, wing: wing * 0.4 },
  ],
});

const flap = (wing: number, more: PetPose = {}): PetPose => ({ wing, wing2: -wing, ...more });

const BIRD: Style = {
  idle: cycle(4, (k) => flap(-14 + 16 * sin(k), { bob: Math.round(sin(k)), wave: [1, k] })),
  run: cycle(6, (k) =>
    flap(-24 + 32 * sin(k), { bob: Math.round(2 * sin(k + 0.1)), wave: [2, k] }),
  ),
  windup: [flap(14, { bob: 2, head: 6, wave: [1, 0.2] })],
  strike: [
    flap(-62, { bob: -2, head: -12, wave: [2, 0.5] }),
    flap(-30, { bob: 0, head: -6, wave: [2, 0.8] }),
  ],
};

const SNAKE: Style = {
  idle: cycle(4, (k) => ({ wave: [0.8, k], head: 5 * sin(k) })),
  run: cycle(6, (k) => ({ wave: [2, k], head: 7 * sin(k), reach: -1 })),
  windup: [{ wave: [1, 0.2], head: 16, reach: 4 }],
  strike: [
    { wave: [2, 0.5], head: -24, reach: -7 },
    { wave: [1, 0.7], head: -8, reach: -3 },
  ],
};

/** Bọ nhiều chân: từng đôi chân so le, người lắc nhẹ. */
const BEETLE: Style = {
  idle: cycle(4, (k) => ({ bob: k === 0.25 || k === 0.5 ? 1 : 0, head: 3 * sin(k) })),
  run: cycle(6, (k) => ({
    f1: 22 * sin(k),
    f2: -20 * sin(k),
    h1: 20 * sin(k),
    h2: -20 * sin(k),
    bob: Math.round(-Math.abs(sin(k))),
    head: 4 * sin(k),
  })),
  windup: [{ bob: 2, push: 2, head: -6, f1: -20, h1: 24, h2: 20, f2: 24 }],
  strike: [
    { bob: -1, push: -3, head: 12, f1: 25, h1: -28, h2: -24, f2: -28 },
    { bob: 1, push: -1, head: -4 },
  ],
};

export type PetKind = "beast" | "bird" | "snake" | "beetle";

interface PetLook {
  readonly kind: PetKind;
  /** Các thế để xoay hình một khung. */
  readonly style?: Style;
  /** Dải khung vẽ sẵn trong art/tu-ve/linh-thu/, xếp theo thứ tự PET_ACTIONS. */
  readonly strip?: string;
}

/** Linh thú do thần thông `id` gọi ra; `kind` "bird" là bay lơ lửng. */
const summon = (id: string, kind: PetKind): readonly [string, PetLook] => [
  `linh-thu-${id}`,
  { kind, strip: id },
];

/** Khóa hình linh sủng trong SPRITES và linh thú triệu hồi có dải động tác, theo thứ tự hàng trong ảnh. */
export const PET_LOOKS: Readonly<Record<string, PetLook>> = {
  "pet-thanh-linh-ho": { kind: "beast", style: quad(46, 24) },
  "pet-xich-viem-phuong": { kind: "bird", style: BIRD },
  "pet-huyen-thuy-xa": { kind: "snake", style: SNAKE },
  "pet-kim-loi-thu": { kind: "beast", style: quad(42, 16) },
  "pet-thach-giap-trung": { kind: "beetle", style: BEETLE },
  "pet-bach-trach": { kind: "beast", style: quad(30, 0, 20) },
  ...Object.fromEntries([
    summon("trieu-linh-ho", "beast"),
    summon("cuu-vi-thien-ho", "beast"),
    summon("linh-xa", "snake"),
    summon("bach-cot", "bird"),
    summon("dich-thu", "beast"),
    summon("thiem-thu", "beast"),
    summon("thuy-mau", "bird"),
    summon("hoa-buc", "bird"),
    summon("dan-hon", "bird"),
    summon("ta-nhan", "bird"),
  ]),
};

export const PET_SHEET = "pet-anim";
/** Khung rộng hơn hình 32×32 để cánh và chân xoay không bị cắt; hình nằm chính giữa. */
export const PET_FRAME = { w: 56, h: 52, ox: 12, oy: 10 } as const;

const COUNT: Readonly<Record<PetAction, number>> = { idle: 4, run: 6, windup: 1, strike: 2 };
export const PET_COLUMNS = PET_ACTIONS.reduce((n, a) => n + COUNT[a], 0);

/** Số khung của một động tác, giống nhau ở mọi con. */
export const petFrameCount = (action: PetAction): number => COUNT[action];

const rows = new Map(Object.keys(PET_LOOKS).map((key, i) => [key, i]));

/** Số thứ tự khung trong ảnh; -1 nếu con này không có dải động tác. */
export function petFrame(key: string, action: PetAction, i: number): number {
  const row = rows.get(key);
  if (row === undefined) return -1;
  let at = row * PET_COLUMNS;
  for (const a of PET_ACTIONS) {
    if (a === action) break;
    at += COUNT[a];
  }
  return at + (i % COUNT[action]);
}
