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
  "linh-thu-trieu-linh-ho": FOX,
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
  "linh-thu-cuu-vi-thien-ho": {
    joints: [
      { part: "f2", has: box(9, 24, 12, 32), at: [11, 23] },
      { part: "f1", has: box(13, 24, 16, 32), at: [14, 23] },
      { part: "h2", has: box(18, 24, 21, 32), at: [20, 23] },
      { part: "h1", has: box(22, 24, 26, 32), at: [24, 23] },
      { part: "head", has: (x, y) => x <= 9 && y <= 21, at: [10, 17] },
      { part: "tail", has: (x, y) => y <= 15 || x >= 26, at: [17, 17], behind: true, overlap: 9 },
    ],
  },
  "pet-huyen-quy": {
    joints: [
      { part: "head", has: box(0, 16, 9, 24), at: [10, 20] },
      { part: "f1", has: box(6, 25, 13, 32), at: [11, 24] },
      { part: "h1", has: box(26, 16, 31, 25), at: [26, 19] },
      { part: "tail", has: box(23, 3, 31, 12), at: [29, 13], behind: true },
    ],
  },
  "pet-nguyet-tho": {
    joints: [
      { part: "head", has: box(0, 0, 14, 20), at: [12, 20], overlap: 4 },
      { part: "f1", has: box(5, 21, 10, 27), at: [10, 22] },
      { part: "h1", has: box(8, 28, 20, 32), at: [18, 27], overlap: 4 },
    ],
  },
  "pet-hoa-ky-lan": {
    joints: [
      { part: "f2", has: box(0, 23, 5, 30), at: [6, 22], behind: true },
      { part: "f1", has: box(11, 23, 18, 32), at: [16, 22] },
      { part: "head", has: box(0, 10, 15, 22), at: [14, 16] },
      { part: "h2", has: box(19, 16, 23, 25), at: [21, 15], behind: true },
      { part: "h1", has: box(25, 17, 31, 25), at: [26, 16] },
      { part: "tail", has: box(15, 0, 31, 6), at: [27, 7], behind: true },
    ],
  },
  "pet-ty-huu": {
    joints: [
      { part: "f1", has: box(14, 25, 17, 32), at: [15, 24] },
      { part: "head", has: box(0, 18, 13, 32), at: [13, 21] },
      { part: "h2", has: box(22, 26, 26, 32), at: [24, 25] },
      { part: "h1", has: box(27, 25, 31, 32), at: [29, 24] },
      { part: "tail", has: (x, y) => x >= 13 && y <= 4, at: [27, 6], behind: true },
    ],
  },
  "linh-thu-trieu-thanh-loan": {
    joints: [
      { part: "head", has: (x, y) => x <= 9 && y <= 15, at: [11, 15] },
      { part: "wing2", has: (x, y) => x >= 12 && x <= 18 && y <= 9, at: [15, 14], behind: true },
      { part: "wing", has: (x, y) => x >= 17 && y <= 13, at: [17, 15] },
    ],
    wave: "flame",
  },
  "linh-thu-linh-xa": {
    joints: [{ part: "head", has: box(0, 3, 13, 12), at: [14, 6] }],
    wave: "body",
  },
  // Phần f1 của đầu lâu là hàm dưới.
  "linh-thu-bach-cot": {
    joints: [{ part: "f1", has: box(7, 16, 16, 20), at: [17, 15] }],
    wave: "flame",
  },
  "linh-thu-dich-thu": { joints: [] },
  "linh-thu-thiem-thu": {
    joints: [
      { part: "f1", has: box(0, 23, 9, 32), at: [10, 22] },
      { part: "h1", has: box(14, 27, 21, 32), at: [21, 27], overlap: 3 },
    ],
  },
  "linh-thu-thuy-mau": { joints: [], wave: "flame" },
  "linh-thu-hoa-buc": {
    joints: [
      { part: "wing", has: (x, y) => x <= 9 && y >= 7, at: [10, 13], behind: true },
      { part: "wing2", has: (x, y) => x >= 19 && y <= 15, at: [19, 11], behind: true },
    ],
  },
  "linh-thu-dan-hon": { joints: [], wave: "flame" },
  // Hai chùm xúc tu bên trái, bên phải và chùm trên đỉnh.
  "linh-thu-ta-nhan": {
    joints: [
      { part: "wing", has: (x, y) => x <= 7 && (y <= 13 || y >= 21), at: [8, 14], behind: true },
      { part: "wing2", has: (x, y) => x >= 23 && y >= 6, at: [23, 13], behind: true },
      { part: "tail", has: (x, y) => x >= 21 && y <= 7, at: [21, 8], behind: true },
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
  return bend(out, pose);
}

/** Nghiêng rồi co giãn cả khung; mốc co giãn ở chân, mốc nghiêng ở tâm hình. */
function bend(img: PNG, { tilt = 0, squash = [1, 1] }: PetPose): PNG {
  const [kx, ky] = squash;
  if (!tilt && kx === 1 && ky === 1) return img;
  const out = new PNG({ width: img.width, height: img.height });
  const cx = PET_FRAME.ox + 15.5;
  const cy = PET_FRAME.oy + 17;
  const foot = PET_FRAME.oy + 30;
  const a = (tilt * Math.PI) / 180;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const dx = (x - cx) / kx;
      const dy = foot + (y - foot) / ky - cy;
      const sx = Math.round(cx + dx * Math.cos(a) - dy * Math.sin(a));
      const sy = Math.round(cy + dx * Math.sin(a) + dy * Math.cos(a));
      if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue;
      const i = (sy * img.width + sx) * 4;
      out.data.set(img.data.subarray(i, i + 4), (y * out.width + x) * 4);
    }
  }
  return out;
}
