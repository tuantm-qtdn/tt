/**
 * Động tác của tu sĩ. `pnpm bake:sprites` bẻ các lớp hình (tay, chân, đầu, áo, áo choàng) theo
 * từng thế dưới đây rồi xuất mỗi tu sĩ một dải khung; màn trận chỉ nạp dải của tu sĩ đang chơi.
 */

/** Một thế. Đơn vị là pixel hoặc độ; bỏ trống là 0. Hình gốc quay mặt sang trái. */
export interface Pose {
  /** Thân trên dịch xuống. */
  readonly bob?: number;
  /** Đỉnh đầu nghiêng sang phải, chân đứng yên. */
  readonly lean?: number;
  /** Góc nhấc tay cầm vũ khí (bên trái hình) và tay kia, dương là đưa lên. */
  readonly front?: number;
  readonly back?: number;
  /** Góc xoay thêm của vũ khí quanh bàn tay, dương là ngả mũi về trước. */
  readonly swing?: number;
  /** Nhấc từng bàn chân. */
  readonly footL?: number;
  readonly footR?: number;
  /** Gấu áo và áo choàng đưa sang phải. */
  readonly hem?: number;
}

export interface DollAnim {
  readonly fps: number;
  readonly loop: boolean;
  readonly poses: readonly Pose[];
}

const IDLE: DollAnim = {
  fps: 4,
  loop: true,
  poses: [
    {},
    { bob: 1, front: -3, back: -3 },
    { bob: 1, front: -5, back: -5, hem: 1 },
    { front: -2, back: -2, hem: 1 },
  ],
};

const WALK: DollAnim = {
  fps: 12,
  loop: true,
  poses: [
    { footL: 1, front: 12, back: -8, hem: 1, lean: -1 },
    { footL: 3, front: 18, back: -14, hem: 2, bob: -1, lean: -1 },
    { footL: 1, front: 8, back: -6, hem: 1, lean: -1 },
    { footR: 1, front: -6, back: 10, hem: 0, lean: -1 },
    { footR: 3, front: -12, back: 18, hem: -1, bob: -1, lean: -1 },
    { footR: 1, front: -4, back: 8, hem: 0, lean: -1 },
  ],
};

/** Chém hoặc đâm bằng vũ khí ở tay trước. */
const SLASH: DollAnim = {
  fps: 16,
  loop: false,
  poses: [
    { front: 35, swing: -45, back: -10, lean: 1, hem: -1 },
    { front: 45, swing: 15, back: 5, lean: -1, bob: 1, hem: 1 },
    { front: 25, swing: 70, back: 25, lean: -3, bob: 1, hem: 2, footR: 1 },
    { front: 8, swing: 45, back: 12, lean: -1, hem: 1 },
  ],
};

/** Vung tay trước đánh pháp thuật ra. */
const CAST: DollAnim = {
  fps: 16,
  loop: false,
  poses: [
    { front: -15, back: -15, bob: 1, lean: 1, hem: -1 },
    { front: 45, back: 15, lean: -1, hem: 1 },
    { front: 75, back: 30, bob: -1, lean: -2, hem: 2 },
    { front: 35, back: 12, hem: 1 },
  ],
};

/** Như CAST nhưng pháp khí ở tay sau. */
const CAST_BACK: DollAnim = {
  ...CAST,
  poses: CAST.poses.map((p) => ({ ...p, front: p.back ?? 0, back: p.front ?? 0 })),
};

/** Đấm thẳng hai tay liên tiếp. */
const PUNCH: DollAnim = {
  fps: 16,
  loop: false,
  poses: [
    { front: -20, back: 30, lean: 1, bob: 1 },
    { front: 50, back: -20, lean: -3, bob: 1, footR: 1 },
    { front: 10, back: 50, lean: -2, bob: 1, footL: 1 },
    { front: 5, back: 15, lean: -1 },
  ],
};

const HURT: DollAnim = {
  fps: 8,
  loop: false,
  poses: [{ front: 40, back: 40, lean: 3, bob: 1, swing: -20, hem: -2 }],
};

/** `attack` khi đứng yên, `strike` là cùng thế ra đòn nhưng chân vẫn bước. */
export type DollAction = "idle" | "walk" | "attack" | "strike" | "hurt";

const ATTACK: Readonly<Record<string, DollAnim>> = {
  "kiem-tu": SLASH,
  "hoa-phap-tu": CAST,
  "the-tu": PUNCH,
  "loi-tu": CAST_BACK,
  "phu-tu": CAST_BACK,
  "tran-tu": CAST,
  "dan-tu": CAST,
  "ngu-thu-su": SLASH,
  "phat-tu": SLASH,
  "ma-tu": SLASH,
  "thuy-tu": CAST,
  "bang-tu": CAST,
  "hon-don-tu": CAST,
};

/** Mã tu sĩ có dải động tác. */
export const DOLLS: readonly string[] = Object.keys(ATTACK);

export const DOLL_ACTIONS: readonly DollAction[] = ["idle", "walk", "attack", "strike", "hurt"];

const STEPS: readonly Pose[] = [{ footL: 2 }, { footL: 3 }, { footR: 2 }, { footR: 3 }];

export function dollAnim(id: string, action: DollAction): DollAnim {
  const attack = ATTACK[id] ?? CAST;
  switch (action) {
    case "idle":
      return IDLE;
    case "walk":
      return WALK;
    case "attack":
      return attack;
    case "strike":
      return {
        ...attack,
        poses: attack.poses.map((p, i) => ({
          ...p,
          footL: STEPS[i]?.footL ?? 0,
          footR: STEPS[i]?.footR ?? 0,
        })),
      };
    case "hurt":
      return HURT;
  }
}

/** Vị trí trong dải của từng khung thuộc động tác. */
export function dollFrames(id: string, action: DollAction): number[] {
  let at = 0;
  for (const a of DOLL_ACTIONS) {
    const n = dollAnim(id, a).poses.length;
    if (a === action) return Array.from({ length: n }, (_, i) => at + i);
    at += n;
  }
  return [];
}

export const dollSheet = (id: string): string => `doll-${id}`;

/** Khung rộng hơn hình 32×32 để vũ khí vung ra không bị cắt; hình gốc nằm lệch vào `ox`, `oy`,
 * đúng giữa chiều ngang để lật hình không bị giật. */
export const DOLL_FRAME = { w: 112, h: 80, ox: 40, oy: 34 } as const;
