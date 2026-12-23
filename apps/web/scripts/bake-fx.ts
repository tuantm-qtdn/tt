/**
 * Xuất hiệu ứng pixelfx thành sprite sheet PNG + JSON (định dạng Aseprite) cho Phaser.
 *
 *   pnpm bake:fx           ghi vào apps/web/public/fx/
 *   pnpm bake:fx --check   chỉ báo lỗi nếu file đã commit khác với bản bake lại
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FX_MANIFEST } from "@tt/shared";

interface Rendered {
  n: number;
  fps: number;
  frames: unknown[];
}
interface FxLib {
  loadEffect(id: string): Promise<unknown>;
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
  ): { png: Uint8Array; json: { frames: { filename: string }[]; meta: { image: string } } };
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PIXELFX = join(ROOT, "node_modules", "pixelfx");
const OUT = join(ROOT, "apps", "web", "public", "fx");
const check = process.argv.includes("--check");

// pixelfx không export tools/ nên nạp thẳng theo đường dẫn file.
const lib = (await import(pathToFileURL(join(PIXELFX, "tools", "lib", "fxlib.mjs")).href)) as FxLib;

const files = new Map<string, Uint8Array | string>();
for (const e of FX_MANIFEST) {
  const fx = await lib.loadEffect(e.id);
  const r = lib.renderFrames(fx, {
    seed: e.seed,
    bg: "none",
    actor: false,
    ...(e.fps ? { fps: e.fps } : {}),
    ...(e.options ? { options: e.options } : {}),
  });
  // Cắt sau khi vẽ, vì hiệu ứng tính dồn từ khung đầu.
  r.frames = r.frames.slice(
    Math.round((e.from ?? 0) * r.fps),
    e.to === undefined ? undefined : Math.round(e.to * r.fps),
  );
  r.n = r.frames.length;
  const sheet = lib.spriteSheet(fx, r, e.key);
  // Phaser tìm khung Aseprite theo số thứ tự; để tên gốc "<key> 0" thì hoạt ảnh không có khung nào.
  sheet.json.frames.forEach((f, i) => (f.filename = String(i)));
  files.set(`${e.key}.png`, sheet.png);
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
  const stale = existsSync(OUT)
    ? readdirSync(OUT).filter((f) => f.includes(".") && !files.has(f))
    : [];
  if (bad.length || stale.length) {
    console.error("public/fx lệch với fx-manifest. Chạy pnpm bake:fx rồi commit.");
    for (const [n] of bad) console.error(`  khác: ${n}`);
    for (const n of stale) console.error(`  thừa: ${n}`);
    process.exit(1);
  }
  console.log("public/fx khớp với fx-manifest.");
} else {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "LICENSES"), { recursive: true });
  for (const [name, data] of files) writeFileSync(join(OUT, name), data);
  console.log(`Đã ghi ${files.size} file vào ${OUT}`);
}
