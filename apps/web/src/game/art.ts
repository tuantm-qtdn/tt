import type * as Phaser from "phaser";

/** Hình vẽ lúc chạy: chữ số sát thương và màn tối viền. Mọi hình khác nằm trong sprite-manifest.ts. */

/** Chữ số 3×5 cho số sát thương, xếp ngang thành một ảnh để làm RetroFont. */
const DIGITS = [
  "###|#.#|#.#|#.#|###",
  ".#.|##.|.#.|.#.|###",
  "##.|..#|.#.|#..|###",
  "##.|..#|.#.|..#|##.",
  "#.#|#.#|###|..#|..#",
  "###|#..|##.|..#|##.",
  ".##|#..|###|#.#|###",
  "###|..#|.#.|.#.|.#.",
  "###|#.#|###|#.#|###",
  "###|#.#|###|..#|##.",
];
export const DIGIT_CELL = { w: 4, h: 6 };

export function makeDigits(scene: Phaser.Scene): void {
  if (scene.textures.exists("digits")) return;
  const tex = scene.textures.createCanvas("digits", DIGIT_CELL.w * DIGITS.length, DIGIT_CELL.h);
  if (!tex) return;
  const ctx = tex.context;
  DIGITS.forEach((glyph, d) => {
    glyph.split("|").forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== "#") return;
        ctx.fillStyle = "#000000";
        ctx.fillRect(d * DIGIT_CELL.w + x + 1, y + 1, 1, 1);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(d * DIGIT_CELL.w + x, y, 1, 1);
      });
    });
  });
  tex.refresh();
}

/** Vẽ lại màn tối dần ra mép theo kích thước khung nhìn. */
/** Bán kính phần nhìn rõ trong ảnh sương, pixel. */
export const FOG_HOLE = 64;

/** Màn sương có lỗ tròn ở giữa; ảnh rộng gấp 16 lần lỗ nên phủ kín màn hình khi tầm nhìn nhỏ. */
export function drawFog(scene: Phaser.Scene): void {
  if (scene.textures.exists("fog")) return;
  const size = FOG_HOLE * 16;
  const tex = scene.textures.createCanvas("fog", size, size);
  if (!tex) return;
  const ctx = tex.context;
  const c = size / 2;
  const g = ctx.createRadialGradient(c, c, FOG_HOLE * 0.6, c, c, FOG_HOLE * 1.35);
  g.addColorStop(0, "rgba(20, 30, 32, 0)");
  g.addColorStop(1, "rgba(20, 30, 32, 0.94)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

export function drawVignette(scene: Phaser.Scene, w: number, h: number): void {
  const old = scene.textures.exists("vignette")
    ? (scene.textures.get("vignette") as Phaser.Textures.CanvasTexture)
    : null;
  const tex = old ?? scene.textures.createCanvas("vignette", w, h);
  if (!tex) return;
  tex.setSize(w, h);
  const ctx = tex.context;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  // Hình tròn đơn vị kéo giãn theo khung nhìn thành elip.
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / 2, h / 2);
  const g = ctx.createRadialGradient(0, 0, 0.55, 0, 0, 1.4);
  g.addColorStop(0, "rgba(5, 7, 10, 0)");
  g.addColorStop(1, "rgba(5, 7, 10, 0.8)");
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  tex.refresh();
}
