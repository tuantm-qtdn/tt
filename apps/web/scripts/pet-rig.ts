/** Cắt hình linh sủng 32×32 (quay mặt sang trái) thành từng phần rồi xoay theo thế. */
import { PNG } from "pngjs";
import { PET_FRAME, type PetPart, type PetPose } from "../src/game/pet-anim.ts";

interface Joint {
  readonly part: PetPart;
  /** Điểm ảnh thuộc phần này; phần khai trước nhận trước. */
  readonly has: (x: number, y: number) => boolean;
  readonly at: readonly [x: number, y: number];
  /** Vẽ sau lưng thân. */
  readonly behind?: boolean;
  /** Bán kính quanh khớp vẫn giữ lại trên thân để xoay không hở, mặc định OVERLAP. */
  readonly overlap?: number;
}

interface Rig {
  readonly joints: readonly Joint[];
  /** Phần thân uốn theo `wave`: rắn uốn dọc theo chiều ngang, lửa đuôi phượng lắc ngang. */
  readonly wave?: "body" | "flame";
}

const box =
  (x0: number, y0: number, x1: number, y1: number) =>
  (x: number, y: number): boolean =>
    x >= x0 && x <= x1 && y >= y0 && y <= y1;

const FOX: Rig = {
  joints: [
    { part: "head", has: box(0, 5, 9, 17), at: [10, 15] },
    { part: "f1", has: box(9, 20, 14, 29), at: [12, 19] },
    { part: "f2", has: box(5, 18, 8, 26), at: [9, 18], behind: true },
    { part: "h2", has: box(18, 19, 21, 25), at: [20, 18], behind: true },
    { part: "h1", has: box(23, 18, 27, 27), at: [24, 17] },
    { part: "tail", has: box(26, 11, 31, 20), at: [25, 13], behind: true },
  ],
};

export const PET_RIGS: Readonly<Record<string, Rig>> = {
  "pet-thanh-linh-ho": FOX,
  "linh-ho": FOX,
  "pet-xich-viem-phuong": {
    joints: [
      { part: "head", has: box(11, 0, 20, 10), at: [16, 11] },
      { part: "wing", has: (x, y) => x <= 10 && y <= 22, at: [10, 17], behind: true },
      { part: "wing2", has: (x, y) => x >= 21 && y <= 20, at: [21, 17], behind: true },
    ],
    wave: "flame",
  },
  "pet-huyen-thuy-xa": {
    joints: [{ part: "head", has: box(3, 1, 13, 13), at: [14, 11] }],
    wave: "body",
  },
  "pet-kim-loi-thu": {
    joints: [
      { part: "head", has: (x, y) => x <= 9 && y >= 12, at: [10, 18] },
      { part: "f1", has: box(10, 24, 18, 32), at: [16, 23] },
      { part: "h1", has: box(26, 18, 30, 27), at: [26, 18] },
      { part: "tail", has: (x, y) => x >= 23 && y <= 9, at: [23, 9], behind: true },
    ],
  },
  "pet-thach-giap-trung": {
    joints: [
      { part: "f1", has: box(0, 19, 3, 28), at: [4, 20] },
      { part: "h1", has: box(16, 23, 20, 32), at: [18, 22] },
      { part: "f2", has: box(21, 23, 25, 32), at: [22, 22] },
      { part: "h2", has: box(26, 20, 31, 32), at: [25, 21] },
      { part: "head", has: (x, y) => x <= 16 && y >= 17, at: [15, 21] },
    ],
  },
  "pet-bach-trach": {
    joints: [
      { part: "wing", has: (x, y) => x >= 17 && y <= 18, at: [18, 16] },
      { part: "head", has: (x, y) => x <= 12 && y <= 15, at: [9, 16] },
      { part: "f2", has: box(1, 25, 6, 32), at: [6, 24], behind: true },
      { part: "f1", has: box(7, 25, 13, 32), at: [10, 24] },
      { part: "h2", has: box(15, 24, 21, 32), at: [20, 23], behind: true },
      { part: "h1", has: box(22, 24, 30, 32), at: [24, 23] },
    ],
  },
  "cuu-vi-ho": {
    joints: [
      { part: "f2", has: box(9, 24, 12, 32), at: [11, 23] },
      { part: "f1", has: box(13, 24, 16, 32), at: [14, 23] },
      { part: "h2", has: box(18, 24, 21, 32), at: [20, 23] },
      { part: "h1", has: box(22, 24, 26, 32), at: [24, 23] },
      { part: "head", has: (x, y) => x <= 9 && y <= 21, at: [10, 17] },
      { part: "tail", has: (x, y) => y <= 15 || x >= 26, at: [17, 17], behind: true, overlap: 9 },
    ],
  },
};

const OVERLAP = 2.3;

/** Vẽ một thế vào khung PET_FRAME, chưa có viền. `img` là hình đã đổi màu, chưa tô viền. */
export function posePet(img: PNG, rig: Rig, pose: PetPose): PNG {
  const out = new PNG({ width: PET_FRAME.w, height: PET_FRAME.h });
  const { bob = 0, push = 0, reach = 0, wave = [0, 0] } = pose;
  const dark = (i: number) =>
    (img.data[i] ?? 0) + (img.data[i + 1] ?? 0) + (img.data[i + 2] ?? 0) <= 24;
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return -1;
    const i = (y * img.width + x) * 4;
    return (img.data[i + 3] ?? 0) > 127 && !dark(i) ? i : -1;
  };
  const owner = (x: number, y: number) => rig.joints.find((j) => j.has(x, y));

  // Dò ngược từng điểm đích để xoay không thủng lỗ.
  const paint = (pick: (x: number, y: number) => number) => {
    for (let y = 0; y < out.height; y++) {
      for (let x = 0; x < out.width; x++) {
        const i = pick(x - PET_FRAME.ox, y - PET_FRAME.oy);
        if (i >= 0) out.data.set(img.data.subarray(i, i + 4), (y * out.width + x) * 4);
      }
    }
  };

  const joint = (j: Joint) => {
    const a = (-(pose[j.part] ?? 0) * Math.PI) / 180;
    const [cx, cy] = j.at;
    const mx = push + (j.part === "head" ? reach : 0);
    paint((x, y) => {
      const dx = x - mx - cx;
      const dy = y - bob - cy;
      const sx = Math.round(cx + dx * Math.cos(a) - dy * Math.sin(a));
      const sy = Math.round(cy + dx * Math.sin(a) + dy * Math.cos(a));
      return owner(sx, sy) === j ? at(sx, sy) : -1;
    });
  };
  const body = () => {
    const [amp, phase] = wave;
    paint((x, y) => {
      let sx = x - push;
      let sy = y - bob;
      if (rig.wave === "body") {
        sy -= Math.round(amp * Math.sin(sx * 0.32 + phase * Math.PI * 2));
        // Cổ dài theo đầu: phần sát đầu trượt nhiều, về sau tắt dần.
        if (sy < 15) sx -= Math.round(reach * Math.max(0, Math.min(1, (22 - sx) / 9)));
      } else if (rig.wave === "flame" && sy > 21) {
        const k = Math.min(1, (sy - 21) / 8);
        sx -= Math.round(amp * k * Math.sin(sy * 0.7 + phase * Math.PI * 2));
      }
      const o = owner(sx, sy);
      const near = o && Math.hypot(sx - o.at[0], sy - o.at[1]) <= (o.overlap ?? OVERLAP);
      return !o || near ? at(sx, sy) : -1;
    });
  };

  for (const j of rig.joints) if (j.behind) joint(j);
  body();
  for (const j of rig.joints) if (!j.behind) joint(j);
  return out;
}
