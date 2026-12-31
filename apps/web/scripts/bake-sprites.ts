/**
 * Ghép hình gốc trong apps/web/art/ thành atlas cho màn trận (sprite-manifest.ts)
 * và cảnh nền, cùng các lưới icon cho giao diện (icon-sheets.ts).
 *
 *   pnpm bake:sprites           ghi vào apps/web/public/sprites/
 *   pnpm bake:sprites --check   chỉ báo lỗi nếu file đã commit khác với bản bake lại
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { outfitsOf, TRAILS, WINGS } from "@tt/shared";
import { PNG } from "pngjs";
import { encodeWebp, sameWebp } from "./webp.ts";
import { DOLL_ACTIONS, DOLL_FRAME, dollAnim, DOLLS, dollSheet } from "../src/game/doll-anim.ts";
import { DOLL_ART, dollPath } from "../src/game/doll-art.ts";
import { PET_ACTIONS, PET_COLUMNS, PET_FRAME, PET_LOOKS, PET_SHEET } from "../src/game/pet-anim.ts";
import {
  dresses,
  lookSheet,
  OUTFIT_ART,
  PHANTOM,
  phantomTexture,
  TRAIL,
  trailTexture,
  WING,
  wingTexture,
} from "../src/game/outfit-art.ts";
import { cellAt, ICON_SHEETS, sheetRows } from "../src/game/icon-sheets.ts";
import {
  GROUND_TILES,
  GROUNDS,
  groundTexture,
  homeScene,
  type Recolor,
  SCENES,
  type SpriteEntry,
  SPRITES,
} from "../src/game/sprite-manifest.ts";
import { type DollLayer, poseDoll } from "./doll-rig.ts";
import { PET_RIGS, posePet } from "./pet-rig.ts";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const ART = join(WEB, "art");
const OUT = join(WEB, "public", "sprites");
const ATLAS_W = 512;
const TILE = 32;
const check = process.argv.includes("--check");

const SOURCES: Readonly<Record<string, { name: string; url: string; note: string }>> = {
  dcss: {
    name: "Dungeon Crawl Stone Soup tiles (bản Nov-2015)",
    url: "https://github.com/crawl/tiles/tree/a6ea1655db5c044829d9eea19a232fa6fcac87b0",
    note: "Các tác giả của Dungeon Crawl Stone Soup, CC0 1.0",
  },
  "dcss-sua": {
    name: "Dungeon Crawl Stone Soup tiles, đã đổi màu và thêm chi tiết cho game này",
    url: "https://opengameart.org/content/dungeon-crawl-32x32-tiles",
    note: "Các tác giả của Dungeon Crawl Stone Soup, CC0 1.0",
  },
  "tu-ve": {
    name: "Tự vẽ cho game này",
    url: "apps/web/art/tu-ve/",
    note: "Hình gốc của dự án",
  },
};

const used = new Set<string>();

/** Vài hình gốc có hai khối IEND liền nhau; pngjs không nhận nên cắt khối thừa. */
const IEND = Buffer.from("0000000049454e44ae426082", "hex");
const decode = (buf: Buffer) => PNG.sync.read(buf.subarray(0, buf.indexOf(IEND) + IEND.length));

function load(path: string): PNG {
  used.add(path);
  const file = join(ART, path);
  if (!existsSync(file)) throw new Error(`thiếu hình gốc: apps/web/art/${path}`);
  return decode(readFileSync(file));
}

/** Hình ngoại trang phải đúng cỡ, vì màn trận và giao diện đặt nó theo cỡ đó. */
function sized(name: string, { w, h }: { w: number; h: number }): PNG {
  const img = load(`tu-ve/ngoai-trang/${name}.png`);
  if (img.width !== w || img.height !== h) throw new Error(`${name}: cần ${w}×${h}`);
  return img;
}

const blank = (width: number, height: number) => new PNG({ width, height });

/** Chồng src lên dst tại (ox, oy), có tính độ trong. */
function over(dst: PNG, src: PNG, ox: number, oy: number): void {
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const s = (y * src.width + x) * 4;
      const a = (src.data[s + 3] ?? 0) / 255;
      if (a === 0) continue;
      const d = ((y + oy) * dst.width + x + ox) * 4;
      const da = (dst.data[d + 3] ?? 0) / 255;
      const oa = a + da * (1 - a);
      for (let c = 0; c < 3; c++) {
        const mixed = ((src.data[s + c] ?? 0) * a + (dst.data[d + c] ?? 0) * da * (1 - a)) / oa;
        dst.data[d + c] = Math.round(mixed);
      }
      dst.data[d + 3] = Math.round(oa * 255);
    }
  }
}

const hex = (s: string): [number, number, number] => {
  const n = Number.parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function drawRows(art: NonNullable<SpriteEntry["draw"]>): PNG {
  const out = blank(Math.max(...art.rows.map((r) => r.length)), art.rows.length);
  art.rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const color = art.palette[ch];
      if (color) out.data.set([...hex(color), 255], (y * out.width + x) * 4);
    });
  });
  return out;
}

/** Giữ độ sáng từng pixel, thay sắc độ và độ đậm. */
function recolor(img: PNG, r: Recolor): void {
  for (let i = 0; i < img.data.length; i += 4) {
    const rgb = [img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0];
    const l = Math.min(1, ((Math.max(...rgb) + Math.min(...rgb)) / 510) * (r.light ?? 1));
    const a = r.saturation * Math.min(l, 1 - l);
    [0, 8, 4].forEach((n, c) => {
      const k = (n + r.hue / 30) % 12;
      img.data[i + c] = Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    });
  }
}

/** Nới ảnh mỗi cạnh 1 pixel rồi tô viền quanh phần đặc; bóng đổ đen không tính là phần đặc. */
function outline(img: PNG, color: string): PNG {
  const out = blank(img.width + 2, img.height + 2);
  const solid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return false;
    const i = (y * img.width + x) * 4;
    const sum = (img.data[i] ?? 0) + (img.data[i + 1] ?? 0) + (img.data[i + 2] ?? 0);
    return (img.data[i + 3] ?? 0) > 127 && sum > 24;
  };
  const rgb = hex(color);
  for (let y = -1; y <= img.height; y++) {
    for (let x = -1; x <= img.width; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))
        out.data.set([...rgb, 255], ((y + 1) * out.width + x + 1) * 4);
    }
  }
  const body = blank(img.width, img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if (solid(x, y)) body.data.set(img.data.subarray(i, i + 4), i);
    }
  }
  over(out, body, 1, 1);
  return out;
}

const dollLayers = (id: string): DollLayer[] => {
  const parts = DOLL_ART[id];
  if (!parts) throw new Error(`không có hình tu sĩ ${id}`);
  return parts.map(({ part, at: [ox, oy] = [0, 0] }) => {
    const path = dollPath(id, part);
    return { path, img: load(path), ox, oy };
  });
};

/** Khung hình đứng yên trong atlas; tâm vẫn là tâm của hình 32×32 để chân chạm đúng chỗ. */
const STAND = { w: 56, h: 60 };
/** Icon lấy từ đỉnh mũ xuống quá gối, vì cả người cao hơn ô. */
const BUST_Y = -10;

/** Cắt tu sĩ đứng yên theo khung `w`×`h`, góc trên trái ở (x, y) của hình gốc. */
function standing(id: string, x: number, y: number, w: number, h: number): PNG {
  const out = blank(w, h);
  const all = poseDoll(dollLayers(id), {});
  PNG.bitblt(all, out, DOLL_FRAME.ox + x, DOLL_FRAME.oy + y, w, h, 0, 0);
  return out;
}

/** Hình đã chồng lớp và đổi màu, chưa có viền. */
function plain(e: SpriteEntry): PNG {
  let img: PNG;
  if (e.doll) img = standing(e.doll, (TILE - STAND.w) / 2, (TILE - STAND.h) / 2, STAND.w, STAND.h);
  else if (e.draw) img = drawRows(e.draw);
  else {
    const layers = (e.layers ?? []).map(load);
    const first = layers[0];
    if (!first) throw new Error(`${e.key}: cần layers hoặc draw`);
    img = blank(first.width, first.height);
    for (const l of layers) over(img, l, 0, 0);
  }
  if (e.recolor) recolor(img, e.recolor);
  return img;
}

function compose(e: SpriteEntry): PNG {
  const img = plain(e);
  return e.outline ? outline(img, e.outline) : img;
}

// Atlas: xếp theo hàng, cách nhau 2 pixel để không lem khi phóng.
const frames: Record<string, unknown> = {};
const placed: { img: PNG; x: number; y: number }[] = [];
let cx = 2;
let cy = 2;
let rowH = 0;
for (const e of SPRITES) {
  if (frames[e.key]) throw new Error(`trùng khóa ${e.key}`);
  const img = compose(e);
  if (cx + img.width + 2 > ATLAS_W) {
    cx = 2;
    cy += rowH + 2;
    rowH = 0;
  }
  placed.push({ img, x: cx, y: cy });
  const size = { w: img.width, h: img.height };
  frames[e.key] = {
    frame: { x: cx, y: cy, ...size },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, ...size },
    sourceSize: size,
  };
  cx += img.width + 2;
  rowH = Math.max(rowH, img.height);
}
const atlas = blank(ATLAS_W, cy + rowH + 2);
for (const p of placed) over(atlas, p.img, p.x, p.y);

const images = new Map<string, PNG>([["atlas.webp", atlas]]);
for (const g of GROUNDS) {
  const tiles = g.tiles.map(load);
  const img = blank(GROUND_TILES * TILE, GROUND_TILES * TILE);
  for (let i = 0; i < GROUND_TILES * GROUND_TILES; i++) {
    const h = Math.imul(i + 7, 2654435761) >>> 0;
    const tile = tiles[(h >>> 12) % tiles.length];
    if (tile) over(img, tile, (i % GROUND_TILES) * TILE, Math.floor(i / GROUND_TILES) * TILE);
  }
  for (let i = 0; i < img.data.length; i++) {
    if (i % 4 !== 3) img.data[i] = Math.min(255, Math.round((img.data[i] ?? 0) * g.light));
  }
  images.set(`${groundTexture(g.zoneId)}.webp`, img);
}

const sprites = new Map(SPRITES.map((e) => [e.key, e]));

// Tu sĩ: mỗi người một dải khung động tác.
for (const id of DOLLS) {
  const layers = dollLayers(id);
  const poses = DOLL_ACTIONS.flatMap((a) => dollAnim(id, a).poses);
  const bake = (name: string, worn: readonly DollLayer[]) => {
    const strip = blank(DOLL_FRAME.w * poses.length, DOLL_FRAME.h);
    poses.forEach((p, i) => over(strip, poseDoll(worn, p), i * DOLL_FRAME.w, 0));
    images.set(`${name}.webp`, strip);
  };
  bake(dollSheet(id), layers);

  // Ngoại trang: pháp y thay áo, tóc, mũ, áo choàng; vũ khí truyền thuyết thay đồ trên tay.
  const inHand = (l: DollLayer) => /player\/hand[12]\//.test(l.path);
  const worn = new Map(
    outfitsOf(id).map((set) => {
      const art = OUTFIT_ART[set.id];
      if (!art) throw new Error(`bộ ${set.id} chưa có hình`);
      const part = (kind: string, file: string, [ox, oy]: readonly [number, number] = [0, 0]) => ({
        path: `player/${kind}/${file}`,
        img: load(`tu-ve/ngoai-trang/${set.id}/${file}.png`),
        ox,
        oy,
      });
      const under = layers.filter((l) => /player\/base\//.test(l.path));
      if (art.legs) under.push({ path: dollPath(id, "legs"), img: load(dollPath(id, "legs")) });
      const kind = (hand: string) => (art.upright ? `${hand}/misc` : hand);
      const robe: readonly DollLayer[] = [
        part("cloak", "cloak", art.cloak),
        ...under,
        part("body", "body"),
        part("hair", "hair", art.hair),
      ];
      const weapon: readonly DollLayer[] = [
        part(kind(art.hand), "weapon", art.weapon),
        ...(art.weapon2
          ? [part(kind(art.hand === "hand1" ? "hand2" : "hand1"), "weapon2", art.weapon2)]
          : []),
      ];
      return [set.id, { robe, weapon }] as const;
    }),
  );
  for (const look of dresses(id))
    bake(lookSheet(id, look), [
      ...(worn.get(look.robe ?? "")?.robe ?? layers.filter((l) => !inHand(l))),
      ...(worn.get(look.weapon ?? "")?.weapon ?? layers.filter(inHand)),
    ]);
  for (const p of outfitsOf(id).flatMap((o) => o.phantoms))
    images.set(`${phantomTexture(p.id)}.webp`, sized(`phap-tuong/${p.id}`, PHANTOM));
}
for (const w of WINGS) images.set(`${wingTexture(w.id)}.webp`, sized(`canh/${w.id}`, WING));
for (const t of TRAILS) images.set(`${trailTexture(t.id)}.webp`, sized(`vet-chan/${t.id}`, TRAIL));

// Linh sủng và linh thú triệu hồi: chung một ảnh, mỗi con một hàng.
{
  const looks = Object.entries(PET_LOOKS);
  const sheet = blank(PET_FRAME.w * PET_COLUMNS, PET_FRAME.h * looks.length);
  looks.forEach(([key, look], row) => {
    const e = sprites.get(key);
    const rig = PET_RIGS[key];
    if (!e || !rig) throw new Error(`linh sủng ${key}: thiếu hình hoặc chưa chia phần`);
    const img = plain(e);
    PET_ACTIONS.flatMap((a) => look.style[a]).forEach((pose, i) => {
      const frame = outline(posePet(img, rig, pose), e.outline ?? "#000000");
      // Viền nới khung mỗi cạnh 1 pixel; cắt lại cho đúng ô.
      const cut = blank(PET_FRAME.w, PET_FRAME.h);
      PNG.bitblt(frame, cut, 1, 1, PET_FRAME.w, PET_FRAME.h, 0, 0);
      over(sheet, cut, i * PET_FRAME.w, row * PET_FRAME.h);
    });
  });
  images.set(`${PET_SHEET}.webp`, sheet);
}

for (const sheet of ICON_SHEETS) {
  const out = blank(sheet.columns * sheet.cell, sheetRows(sheet) * sheet.cell);
  sheet.keys.forEach((key, i) => {
    const sprite = sheet.dir ? undefined : sprites.get(key);
    if (!sheet.dir && !sprite) throw new Error(`${sheet.file}: không có hình ${key}`);
    const img = sprite?.doll
      ? standing(sprite.doll, 0, BUST_Y, sheet.cell, sheet.cell)
      : sprite
        ? compose(sprite)
        : load(`${sheet.dir}/${key}.png`);
    if (img.width !== sheet.cell || img.height < sheet.cell || (!sprite && img.height > sheet.cell))
      throw new Error(`${sheet.file}, ${key}: cần ${sheet.cell}×${sheet.cell}`);
    const { x, y } = cellAt(sheet, i);
    // Hình cao hơn ô (boss có cánh) thì icon lấy phần trên.
    const cut = blank(sheet.cell, sheet.cell);
    PNG.bitblt(img, cut, 0, 0, sheet.cell, sheet.cell, 0, 0);
    over(out, cut, x, y);
  });
  images.set(sheet.file, out);
}

// Cảnh ghép sẵn cho giao diện: mỗi ô một gạch nền, rồi đặt đồ vật theo pixel.
for (const s of SCENES) {
  const img = blank((s.rows[0]?.length ?? 0) * TILE, s.rows.length * TILE);
  s.rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const tiles = s.tiles[ch] ?? [];
      const tile = tiles[(Math.imul(r * 31 + c + 7, 2654435761) >>> 12) % tiles.length];
      if (!tile) throw new Error(`${s.key}: ô "${ch}" không có gạch`);
      over(img, load(tile), c * TILE, r * TILE);
    });
  });
  for (const p of s.objects) {
    const e = p.sprite ? sprites.get(p.sprite) : undefined;
    if (p.sprite && !e) throw new Error(`${s.key}: không có hình ${p.sprite}`);
    over(img, e ? compose(e) : load(p.file ?? ""), p.x, p.y);
  }
  images.set(`${s.key}.webp`, img);
}

for (const id of DOLLS) images.set(`${homeScene(id)}.webp`, load(`tu-ve/dong-phu/${id}.png`));

// Icon ứng dụng: phóng bội số nguyên rồi kéo mép ra cho đủ cỡ.
const logo = load("tu-ve/logo.png");
for (const size of [32, 180, 192, 512]) {
  const zoom = Math.floor(size / logo.width);
  const pad = Math.floor((size - logo.width * zoom) / 2);
  const src = (v: number) => Math.min(logo.width - 1, Math.max(0, Math.floor((v - pad) / zoom)));
  const out = blank(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (src(y) * logo.width + src(x)) * 4;
      out.data.set(logo.data.subarray(i, i + 4), (y * size + x) * 4);
    }
  }
  images.set(`icon-${size}.png`, out);
}

// Icon maskable: Android cắt theo hình tròn/bo góc, nên logo nằm gọn trong vùng an toàn
// (hình tròn đường kính 80%), phần ngoài tô màu nền của logo.
{
  const size = 512;
  const zoom = Math.floor((size * 0.8) / Math.SQRT2 / logo.width);
  const pad = Math.floor((size - logo.width * zoom) / 2);
  const out = blank(size, size);
  const edge = logo.data.subarray(0, 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const lx = Math.floor((x - pad) / zoom);
      const ly = Math.floor((y - pad) / zoom);
      const inside = lx >= 0 && ly >= 0 && lx < logo.width && ly < logo.height;
      const i = (ly * logo.width + lx) * 4;
      out.data.set(inside ? logo.data.subarray(i, i + 4) : edge, (y * size + x) * 4);
    }
  }
  images.set("icon-maskable-512.png", out);
}

const texts = new Map<string, string>();
texts.set(
  "atlas.json",
  JSON.stringify(
    {
      frames,
      meta: { image: "atlas.webp", size: { w: atlas.width, h: atlas.height }, scale: "1" },
    },
    null,
    1,
  ) + "\n",
);
let credits = "# Nguồn hình trong thư mục này\n\nFile do `pnpm bake:sprites` tạo, đừng sửa tay.\n";
for (const [dir, s] of Object.entries(SOURCES)) {
  const list = [...used].filter((p) => p.startsWith(`${dir}/`)).sort();
  if (!list.length) continue;
  credits += `\n## ${s.name}\n\n${s.note}\n${s.url}\n\n${list.map((p) => `- ${p}`).join("\n")}\n`;
}
const own = SPRITES.filter((e) => e.draw).map((e) => e.key);
credits += `\n## Tự vẽ trong sprite-manifest.ts\n\n${own.map((k) => `- ${k}`).join("\n")}\n`;
texts.set("CREDITS.md", credits);

/** Icon ứng dụng giữ PNG vì iOS và manifest cần; so theo điểm ảnh như WebP. */
function samePng(path: string, img: PNG): boolean {
  if (!existsSync(path)) return false;
  const old = PNG.sync.read(readFileSync(path));
  return old.width === img.width && old.height === img.height && old.data.equals(img.data);
}
const same = (n: string, img: PNG) =>
  n.endsWith(".webp") ? sameWebp(join(OUT, n), img) : samePng(join(OUT, n), img);

if (check) {
  const wrong: string[] = [];
  for (const [n, img] of images) if (!(await same(n, img))) wrong.push(n);
  const bad = [
    ...wrong,
    ...[...texts]
      .filter(([n, t]) => !existsSync(join(OUT, n)) || readFileSync(join(OUT, n), "utf8") !== t)
      .map(([n]) => n),
  ];
  const stale = existsSync(OUT)
    ? readdirSync(OUT).filter((f) => !images.has(f) && !texts.has(f))
    : [];
  if (bad.length || stale.length) {
    console.error("public/sprites lệch với sprite-manifest. Chạy pnpm bake:sprites rồi commit.");
    for (const n of bad) console.error(`  khác: ${n}`);
    for (const n of stale) console.error(`  thừa: ${n}`);
    process.exit(1);
  }
  console.log("public/sprites khớp với sprite-manifest.");
} else {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  await Promise.all(
    [...images].map(async ([n, img]) =>
      writeFileSync(
        join(OUT, n),
        n.endsWith(".webp") ? await encodeWebp(img) : PNG.sync.write(img),
      ),
    ),
  );
  for (const [n, t] of texts) writeFileSync(join(OUT, n), t);
  console.log(
    `${SPRITES.length} hình trận, ${ICON_SHEETS.reduce((n, s) => n + s.keys.length, 0)} icon, ghi vào ${OUT}`,
  );
}
