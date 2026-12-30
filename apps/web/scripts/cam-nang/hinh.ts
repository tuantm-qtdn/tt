import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FX_MANIFEST } from "@tt/shared";
import { PNG } from "pngjs";
import { type Pixels, readWebp } from "../webp.ts";

const CONG_KHAI = join(dirname(fileURLToPath(import.meta.url)), "../../public");
const SPRITES = join(CONG_KHAI, "sprites");
const FX = join(CONG_KHAI, "fx");

export interface AtlasFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
interface AseFrame {
  readonly frame: AtlasFrame;
  readonly duration?: number;
}

let khung: Readonly<Record<string, AtlasFrame>> | null = null;
export function atlas(): Readonly<Record<string, AtlasFrame>> {
  if (!khung) {
    const doc = JSON.parse(readFileSync(join(SPRITES, "atlas.json"), "utf8")) as {
      frames: Record<string, AseFrame>;
    };
    khung = Object.fromEntries(Object.entries(doc.frames).map(([k, v]) => [k, v.frame]));
  }
  return khung;
}

/** Chép hình tĩnh của game: mọi thứ trong sprites trừ các dải mặc đồ lẫn bộ và cảnh Động phủ. */
export function chepHinh(dich: string): void {
  mkdirSync(dich, { recursive: true });
  for (const f of readdirSync(SPRITES)) {
    if (!f.endsWith(".webp") || /^(scene|dong-phu)-/.test(f)) continue;
    // doll-<tu sĩ>-<áo>-<vũ khí>: chỉ cần hình gốc và đủ bộ.
    const bo = LAN_BO.exec(f);
    if (bo && !f.endsWith(`-${bo[1]}-${bo[1]}.webp`)) continue;
    copyFileSync(join(SPRITES, f), join(dich, f));
  }
}
let LAN_BO = /^$/;
/** Mã các bộ ngoại trang, để nhận ra dải mặc đủ một bộ. */
export function datMaBo(ma: readonly string[]): void {
  const g = ["goc", ...ma].join("|");
  LAN_BO = new RegExp(`^doll-.+?-(?:${g})-(${g})\\.webp$`);
}

const O = 96;
const KHUNG = 12;
const HANG = 20;
export interface DaiFx {
  /** Tờ ghép thứ mấy, hàng thứ mấy. */
  readonly to: number;
  readonly hang: number;
  readonly n: number;
  readonly ms: number;
}
const daiFx = new Map<string, DaiFx>();

/** Hộp nhỏ nhất ôm hết phần nhìn thấy của mọi khung. */
function hop(png: Pixels, frames: readonly AtlasFrame[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
  for (const f of frames)
    for (let y = 0; y < f.h; y++)
      for (let x = 0; x < f.w; x++)
        if ((png.data[((f.y + y) * png.width + f.x + x) * 4 + 3] ?? 0) > 24) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Ghép mọi hiệu ứng thành vài tờ, mỗi hàng một hiệu ứng, tối đa 12 khung 96×96: nhẹ hơn nhiều lần so
 * với bản dùng trong game mà vẫn thấy được chuyển động.
 */
export async function ghepFx(dich: string): Promise<number> {
  mkdirSync(dich, { recursive: true });
  const soTo = Math.ceil(FX_MANIFEST.length / HANG);
  for (let to = 0; to < soTo; to++) {
    const nhom = FX_MANIFEST.slice(to * HANG, (to + 1) * HANG);
    const ra = new PNG({ width: O * KHUNG, height: O * nhom.length });
    for (const [hang, e] of nhom.entries()) {
      const png = await readWebp(join(FX, `${e.key}.webp`));
      const doc = JSON.parse(readFileSync(join(FX, `${e.key}.json`), "utf8")) as {
        frames: AseFrame[];
      };
      const het = doc.frames;
      const n = Math.min(KHUNG, het.length);
      const chon = Array.from({ length: n }, (_, i) => het[Math.floor((i * het.length) / n)]);
      const ms = het.reduce((s, f) => s + (f.duration ?? 80), 0);
      daiFx.set(e.key, { to, hang, n, ms: Math.min(3000, Math.max(500, Math.round(ms))) });
      const b = hop(
        png,
        het.map((f) => f.frame),
      );
      if (!b) continue;
      const canh = Math.max(b.w, b.h);
      // Lớn hơn ô thì gộp điểm ảnh theo số nguyên, nhỏ hơn nửa ô thì phóng nguyên lần.
      const thu = Math.max(1, Math.ceil(canh / O));
      const phong = thu > 1 ? 1 : Math.max(1, Math.floor(O / canh));
      const w = Math.ceil(b.w / thu) * phong;
      const h = Math.ceil(b.h / thu) * phong;
      chon.forEach((f, i) => {
        if (!f) return;
        const ox = i * O + Math.floor((O - w) / 2);
        const oy = hang * O + Math.floor((O - h) / 2);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const sx = b.x + Math.floor(x / phong) * thu;
            const sy = b.y + Math.floor(y / phong) * thu;
            let [r, g, bl, a] = [0, 0, 0, 0];
            for (let v = 0; v < thu; v++)
              for (let u = 0; u < thu; u++) {
                if (sx + u >= f.frame.w || sy + v >= f.frame.h) continue;
                const p = ((f.frame.y + sy + v) * png.width + f.frame.x + sx + u) * 4;
                const pa = png.data[p + 3] ?? 0;
                r += (png.data[p] ?? 0) * pa;
                g += (png.data[p + 1] ?? 0) * pa;
                bl += (png.data[p + 2] ?? 0) * pa;
                a += pa;
              }
            if (a === 0) continue;
            const q = ((oy + y) * ra.width + ox + x) * 4;
            ra.data[q] = Math.round(r / a);
            ra.data[q + 1] = Math.round(g / a);
            ra.data[q + 2] = Math.round(bl / a);
            ra.data[q + 3] = Math.round(a / (thu * thu));
          }
      });
    }
    writeFileSync(join(dich, `fx-${to}.png`), PNG.sync.write(ra, { deflateLevel: 9 }));
  }
  return soTo;
}

/** Hình động của một hiệu ứng, `z` là cỡ so với ô 96 điểm ảnh. */
export function hinhFx(key: string, z = 1): string {
  const d = daiFx.get(key);
  if (!d) throw new RangeError(`không có hiệu ứng "${key}"`);
  return `<i class="fx" style="background-image:url(hinh/fx-${d.to}.png);--y:${d.hang};--n:${d.n};--z:${z};animation-duration:${d.ms}ms;animation-timing-function:steps(${d.n})"></i>`;
}
export const cssFx = `.fx{--c:${O};--cot:${KHUNG}}`;
