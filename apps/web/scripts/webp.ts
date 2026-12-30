/**
 * Hình của game lưu bằng WebP không mất chi tiết: giống PNG từng điểm ảnh mà nhẹ bằng khoảng một nửa.
 */
import { existsSync } from "node:fs";
import { PNG } from "pngjs";
import sharp from "sharp";

export interface Pixels {
  readonly width: number;
  readonly height: number;
  /** RGBA. */
  readonly data: Uint8Array;
}

export const pngPixels = (png: Uint8Array): Pixels => PNG.sync.read(Buffer.from(png));

export const encodeWebp = ({ width, height, data }: Pixels): Promise<Buffer> =>
  sharp(data, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true, quality: 100, effort: 6 })
    .toBuffer();

export async function readWebp(path: string): Promise<Pixels> {
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data };
}

/** So theo điểm ảnh, vì mỗi bản thư viện nén ra byte khác nhau. Màu của điểm trong suốt không tính. */
export async function sameWebp(path: string, img: Pixels): Promise<boolean> {
  if (!existsSync(path)) return false;
  const old = await readWebp(path);
  if (old.width !== img.width || old.height !== img.height) return false;
  const a = old.data;
  const b = img.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] !== b[i + 3]) return false;
    if (b[i + 3] !== 0 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]))
      return false;
  }
  return true;
}
