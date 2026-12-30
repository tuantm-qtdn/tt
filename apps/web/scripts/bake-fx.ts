/**
 * Xuất hiệu ứng pixelfx thành sprite sheet WebP + JSON (định dạng Aseprite) cho Phaser.
 *
 *   pnpm bake:fx           ghi vào apps/web/public/fx/
 *   pnpm bake:fx --only boss-,dan-   chỉ ghi các khóa có tiền tố này
 *   pnpm bake:fx --check   chỉ báo lỗi nếu file đã commit khác với bản bake lại
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FX_MANIFEST } from "@tt/shared";
import { encodeWebp, type Pixels, pngPixels, sameWebp } from "./webp.ts";

interface Rendered {
  w: number;
  h: number;
  n: number;
  fps: number;
  /** RGBA trên nền trong suốt. */
  frames: { clear: Uint8ClampedArray }[];
}
interface FxLib {
  loadEffect(id: string, dir?: string): Promise<{ meta: { reach?: number } }>;
  renderFrames(
    fx: unknown,
    opts: {
      seed: number;
      bg: "none";
      actor: false;
      fps?: number;
      options?: Readonly<Record<string, unknown>>;
    },
  ): Rendered;
  spriteSheet(
    fx: unknown,
    r: Rendered,
    name: string,
  ): {
    png: Uint8Array;
    json: {
      frames: { filename: string }[];
      meta: { image: string; pixelfx: { pivot: [number, number]; reach?: number } };
    };
  };
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PIXELFX = join(ROOT, "node_modules", "pixelfx");
/** Hiệu ứng tự vẽ của game, cùng khuôn với pixelfx; id bắt đầu bằng `tt/`. */
const OWN = join(ROOT, "apps", "web", "fx");
const OUT = join(ROOT, "apps", "web", "public", "fx");
const check = process.argv.includes("--check");

// pixelfx không export tools/ nên nạp thẳng theo đường dẫn file.
const lib = (await import(pathToFileURL(join(PIXELFX, "tools", "lib", "fxlib.mjs")).href)) as FxLib;

/** Quầng sáng mờ hơn mức này (trên 255) bị bỏ: mắt gần như không thấy mà file nặng gấp đôi. */
const FAINT = 24;

/**
 * Bỏ quầng mờ, gộp các mức màu sát nhau rồi cắt sát hình. Trả vị trí góc trái trên của phần giữ lại
 * và cao độ trung bình của hình (để hình bay hoặc chém xoay quanh đúng tâm).
 */
function compact(r: Rendered): { x: number; y: number; midY: number } {
  let [x0, y0, x1, y1, mass, sumY] = [r.w, r.h, 0, 0, 0, 0];
  for (const { clear: d } of r.frames) {
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] ?? 0;
      if (a < FAINT) {
        d.fill(0, i, i + 4);
        continue;
      }
      d[i + 3] = Math.min(255, Math.round(a / 17) * 17);
      for (let c = i; c < i + 3; c++) d[c] = Math.min(255, Math.round((d[c] ?? 0) / 12) * 12);
      const x = (i / 4) % r.w;
      const y = Math.floor(i / 4 / r.w);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      mass += a;
      sumY += a * y;
    }
  }
  if (mass === 0) throw new Error("hiệu ứng không vẽ gì khi không có nhân vật");
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  for (const f of r.frames) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const at = ((y + y0) * r.w + x0) * 4;
      out.set(f.clear.subarray(at, at + w * 4), y * w * 4);
    }
    f.clear = out;
  }
  r.w = w;
  r.h = h;
  return { x: x0, y: y0, midY: sumY / mass };
}

const files = new Map<string, Uint8Array | string>();
const images = new Map<string, Pixels>();
/** `pnpm bake:fx --only <tiền tố khóa,...>` chỉ ghi vài hiệu ứng, để vẽ thử cho nhanh. */
const only = process.argv[process.argv.indexOf("--only") + 1]?.split(",");
const picked = process.argv.includes("--only")
  ? FX_MANIFEST.filter((e) => only?.some((k) => e.key.startsWith(k)))
  : FX_MANIFEST;

for (const e of picked) {
  const fx = await lib.loadEffect(e.id, e.id.startsWith("tt/") ? OWN : undefined);
  const r = lib.renderFrames(fx, {
    seed: e.seed,
    bg: "none",
    actor: false,
    ...((e.fps ?? e.compact) ? { fps: e.fps ?? 12 } : {}),
    ...(e.options ? { options: e.options } : {}),
  });
  // Cắt sau khi vẽ, vì hiệu ứng tính dồn từ khung đầu.
  r.frames = r.frames.slice(
    Math.round((e.from ?? 0) * r.fps),
    e.to === undefined ? undefined : Math.round(e.to * r.fps),
  );
  r.n = r.frames.length;
  const cut = e.compact ? compact(r) : null;
  const sheet = lib.spriteSheet(fx, r, e.key);
  if (cut) {
    const info = sheet.json.meta.pixelfx;
    // Hình hướng ngang không đứng trên đất thì xoay quanh trục giữa của chính nó.
    const y = e.directional && !e.grounded ? Math.round(cut.midY) : info.pivot[1];
    info.pivot = [e.fromEdge ? 0 : info.pivot[0] - cut.x, y - cut.y];
    // Hình tự vẽ khai sẵn bán kính vùng đòn, vì tia lửa văng ra ngoài vùng đó.
    info.reach =
      fx.meta.reach ??
      (e.directional
        ? r.w - info.pivot[0]
        : Math.max(info.pivot[0], r.w - info.pivot[0], e.grounded ? 0 : r.h / 2));
  }
  // Phaser tìm khung Aseprite theo số thứ tự; để tên gốc "<key> 0" thì hoạt ảnh không có khung nào.
  sheet.json.frames.forEach((f, i) => (f.filename = String(i)));
  images.set(`${e.key}.webp`, pngPixels(sheet.png));
  sheet.json.meta.image = `${e.key}.webp`;
  files.set(`${e.key}.json`, JSON.stringify(sheet.json, null, 1) + "\n");
  console.log(`${e.key.padEnd(18)} ${e.id.padEnd(28)} ${r.n} khung`);
}
for (const name of ["LICENSE", "NOTICE.md"]) {
  files.set(`LICENSES/pixelfx-${name}`, readFileSync(join(PIXELFX, name)));
}

const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex");

if (check) {
  const bad = [...files].filter(([name, data]) => {
    const p = join(OUT, name);
    return !existsSync(p) || sha(readFileSync(p)) !== sha(data);
  });
  const badNames = bad.map(([n]) => n);
  for (const [name, img] of images)
    if (!(await sameWebp(join(OUT, name), img))) badNames.push(name);
  const stale = existsSync(OUT)
    ? readdirSync(OUT).filter((f) => f.includes(".") && !files.has(f) && !images.has(f))
    : [];
  if (badNames.length || stale.length) {
    console.error("public/fx lệch với fx-manifest. Chạy pnpm bake:fx rồi commit.");
    for (const n of badNames) console.error(`  khác: ${n}`);
    for (const n of stale) console.error(`  thừa: ${n}`);
    process.exit(1);
  }
  console.log("public/fx khớp với fx-manifest.");
} else {
  if (picked === FX_MANIFEST) rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "LICENSES"), { recursive: true });
  for (const [name, data] of files) writeFileSync(join(OUT, name), data);
  await Promise.all(
    [...images].map(async ([n, img]) => writeFileSync(join(OUT, n), await encodeWebp(img))),
  );
  console.log(`Đã ghi ${files.size + images.size} file vào ${OUT}`);
}
