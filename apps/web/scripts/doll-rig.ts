/** Bẻ các lớp hình tu sĩ (32×32, nhìn chính diện) thành từng thế động tác. */
import { PNG } from "pngjs";
import { DOLL_FRAME, type Pose } from "../src/game/doll-anim.ts";

/** Một lớp hình và phần cơ thể nó thuộc về, đoán theo thư mục gốc. */
export interface DollLayer {
  readonly path: string;
  readonly img: PNG;
  /** Chỗ góc trên trái của lớp trên hình gốc; bỏ trống là khít khung 32×32. */
  readonly ox?: number;
  readonly oy?: number;
}

type Px = readonly [number, number, number, number];
type Plot = (x: number, y: number, px: Px) => void;

/** Mốc trên hình gốc: vai, bàn tay, cổ, hông. */
const SHOULDER_F = { x: 11, y: 10 };
const SHOULDER_B = { x: 20, y: 10 };
const HAND_F = { x: 6.5, y: 17.5 };
const HAND_B = { x: 24.5, y: 17.5 };
const NECK_Y = 8;
const HIP_Y = 20;
const KNEE_Y = 26;
const FOOT_Y = 31;
const MID_X = 16;

const isArmF = (x: number, y: number) => x < SHOULDER_F.x && y >= 8 && y < HIP_Y;
const isArmB = (x: number, y: number) => x > SHOULDER_B.x && y >= 8 && y < HIP_Y;
const isBlack = (p: Px) => p[0] + p[1] + p[2] <= 24;

function pixels(img: PNG, keep: (x: number, y: number) => boolean, plot: Plot): void {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      const d = img.data;
      if ((d[i + 3] ?? 0) > 127 && keep(x, y))
        plot(x, y, [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0, 255]);
    }
  }
}

const rotate = (x: number, y: number, c: { x: number; y: number }, deg: number) => {
  const a = (deg * Math.PI) / 180;
  const dx = x - c.x;
  const dy = y - c.y;
  return {
    x: c.x + dx * Math.cos(a) - dy * Math.sin(a),
    y: c.y + dx * Math.sin(a) + dy * Math.cos(a),
  };
};

/** Mặt vẽ tạm cỡ một khung, tọa độ theo hình gốc. */
class Part {
  readonly data = new Map<number, Px>();
  private key(x: number, y: number) {
    return (y + DOLL_FRAME.oy) * DOLL_FRAME.w + x + DOLL_FRAME.ox;
  }
  private inside(x: number, y: number) {
    const fx = x + DOLL_FRAME.ox;
    const fy = y + DOLL_FRAME.oy;
    return fx >= 0 && fy >= 0 && fx < DOLL_FRAME.w && fy < DOLL_FRAME.h;
  }
  get(x: number, y: number) {
    return this.inside(x, y) ? this.data.get(this.key(x, y)) : undefined;
  }
  readonly plot: Plot = (x, y, px) => {
    if (this.inside(x, y)) this.data.set(this.key(x, y), px);
  };
  each(fn: Plot): void {
    for (const [k, px] of this.data)
      fn((k % DOLL_FRAME.w) - DOLL_FRAME.ox, Math.floor(k / DOLL_FRAME.w) - DOLL_FRAME.oy, px);
  }
  /** Xoay bằng cách dò ngược từng điểm đích để không thủng lỗ. */
  rotated(c: { x: number; y: number }, deg: number): Part {
    if (deg === 0) return this;
    const out = new Part();
    for (let y = -DOLL_FRAME.oy; y < DOLL_FRAME.h - DOLL_FRAME.oy; y++) {
      for (let x = -DOLL_FRAME.ox; x < DOLL_FRAME.w - DOLL_FRAME.ox; x++) {
        const s = rotate(x, y, c, -deg);
        const px = this.get(Math.round(s.x), Math.round(s.y));
        if (px) out.plot(x, y, px);
      }
    }
    return out;
  }
  /** Bỏ viền đen; viền được tô lại sau khi xoay để luôn dày đúng một pixel. */
  bare(): Part {
    const out = new Part();
    this.each((x, y, px) => {
      if (!isBlack(px)) out.plot(x, y, px);
    });
    return out;
  }
  outlined(keep: (x: number, y: number) => boolean): Part {
    const out = new Part();
    this.each((x, y) => {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (!this.get(x + dx, y + dy) && keep(x + dx, y + dy))
          out.plot(x + dx, y + dy, [0, 0, 0, 255]);
      }
    });
    this.each(out.plot);
    return out;
  }
}

/** Dời lớp hình về đúng chỗ của nó. */
const placed =
  ({ ox = 0, oy = 0 }: DollLayer, plot: Plot): Plot =>
  (x, y, px) =>
    plot(x + ox, y + oy, px);

const kindOf = (path: string) => /player\/([^/]+)\//.exec(path)?.[1] ?? "body";

export function poseDoll(layers: readonly DollLayer[], pose: Pose): PNG {
  const { bob = 0, lean = 0, front = 0, back = 0, swing = 0, footL = 0, footR = 0, hem = 0 } = pose;
  const canvas = new Part();
  /** Nghiêng người: càng cao càng lệch, bàn chân đứng yên. */
  const tilt = (y: number) => Math.round((lean * (FOOT_Y - y)) / FOOT_Y);
  const upper: Plot = (x, y, px) => canvas.plot(x + tilt(y), y + bob, px);
  /** Vải: từ hông trở xuống đưa dần theo `hem`. */
  const cloth: Plot = (x, y, px) => {
    const t = Math.max(0, (y - HIP_Y + 4) / (FOOT_Y - HIP_Y));
    const sx = x + tilt(y) + Math.round(hem * t);
    canvas.plot(sx, y < KNEE_Y ? y + bob : y, px);
    // Thân nhấc lên thì lặp hàng cuối để vải không đứt.
    if (y === KNEE_Y - 1 && bob < 0) canvas.plot(sx, y, px);
  };
  const of = (...kinds: string[]) => layers.filter((l) => kinds.includes(kindOf(l.path)));

  for (const l of of("cloak")) pixels(l.img, () => true, placed(l, cloth));

  // Chân: mỗi bên nhấc riêng; phần trên hông theo thân.
  for (const l of of("base", "legs")) {
    pixels(
      l.img,
      (_, y) => y >= HIP_Y,
      (x, y, px) => {
        const lift = x < MID_X ? footL : footR;
        canvas.plot(x + tilt(y), y - lift, px);
      },
    );
  }
  for (const l of of("base", "legs", "body")) {
    const isBody = kindOf(l.path) === "body";
    pixels(
      l.img,
      (x, y) => !isArmF(x, y) && !isArmB(x, y) && (isBody || (y < HIP_Y && y >= NECK_Y)),
      isBody ? cloth : upper,
    );
  }

  const arm = (isArm: typeof isArmF, shoulder: typeof SHOULDER_F, hand: typeof HAND_F) => {
    const dir = shoulder === SHOULDER_F ? 1 : -1;
    const deg = dir * (shoulder === SHOULDER_F ? front : back);
    const limb = new Part();
    for (const l of of("base", "body")) pixels(l.img, isArm, limb.plot);
    const near = (x: number, y: number) =>
      dir * (shoulder.x - x) > 1 || y > shoulder.y + 3 || y < shoulder.y - 3;
    const turned = deg === 0 ? limb : limb.bare().rotated(shoulder, deg).outlined(near);
    turned.each(upper);

    const item = new Part();
    const held = of(dir === 1 ? "hand1" : "hand2");
    for (const l of held) pixels(l.img, () => true, placed(l, item.plot));
    if (!held.length) return;
    const to = rotate(hand.x, hand.y, shoulder, deg);
    const mx = Math.round(to.x - hand.x);
    const my = Math.round(to.y - hand.y);
    // Pháp khí nhỏ (lửa, bình, sách) giữ thẳng đứng; vũ khí dài xoay quanh bàn tay.
    const long = held.every((l) => !l.path.includes("/misc/"));
    const spin = long ? Math.round(deg * 0.3) - dir * swing : 0;
    const spun =
      spin === 0
        ? item
        : item
            .bare()
            .rotated(hand, spin)
            .outlined(() => true);
    spun.each((x, y, px) => upper(x + mx, y + my, px));
  };
  arm(isArmB, SHOULDER_B, HAND_B);

  for (const l of of("base", "hair", "head")) {
    pixels(
      l.img,
      (_, y) => kindOf(l.path) !== "base" || y < NECK_Y,
      placed(l, (x, y, px) => upper(x + (y > 11 ? Math.sign(hem) : 0), y, px)),
    );
  }
  arm(isArmF, SHOULDER_F, HAND_F);

  const out = new PNG({ width: DOLL_FRAME.w, height: DOLL_FRAME.h });
  canvas.each((x, y, px) => {
    out.data.set(px, ((y + DOLL_FRAME.oy) * out.width + x + DOLL_FRAME.ox) * 4);
  });
  return out;
}
