import type * as Phaser from "phaser";

/**
 * Sprite tạm vẽ bằng lưới ký tự, mỗi ký tự là một pixel ("." là trong suốt).
 * pixelfx chỉ có hiệu ứng, nên nhân vật và yêu thú dùng hình tạm này cho tới khi có bộ hình riêng
 * (tài liệu mục 5.2). Đổi hình chỉ cần sửa file này, mô phỏng không phụ thuộc vào hình.
 */
interface Art {
  rows: readonly string[];
  palette: Readonly<Record<string, string>>;
  scale?: number;
}

const GREEN = { a: "#1f3b1a", b: "#3f7a2c", c: "#7cc45a", e: "#f3d98b" };

export const ART: Readonly<Record<string, Art>> = {
  player: {
    palette: { h: "#2b2433", s: "#f1c9a5", r: "#dfe7f0", b: "#4fd1a1", d: "#1e7a5c", k: "#c7d2fe" },
    rows: [
      "...hhh...",
      "..hhhhh..",
      "..hsssh..",
      "..sssss..",
      "...sss.k.",
      ".rrbbrrk.",
      "r.rbbr.k.",
      "..rbbr...",
      "..dddd...",
      "..d..d...",
      "..d..d...",
      ".hh..hh..",
    ],
  },
  "moc-yeu": {
    palette: GREEN,
    rows: ["...c...", "..cbc..", ".cbbbc.", "cbebebc", "cbbbbbc", ".baaab.", "..a.a.."],
  },
  "doc-nhen": {
    palette: { a: "#2a1636", b: "#6b2f8a", c: "#b06bd4", e: "#f87171" },
    rows: ["b.....b", ".b.b.b.", "..cbc..", "bcebecb", "..cbc..", ".b.b.b.", "b.....b"],
  },
  "dang-xa": {
    palette: GREEN,
    rows: [
      "........cc.",
      ".......cbec",
      "..ccc..cbb.",
      ".cbbbc.cb..",
      "cb...bcb...",
      "b.....bb...",
      "...........",
    ],
  },
  "thanh-lang": {
    palette: { a: "#1e2a3a", b: "#5a7894", c: "#a8c1d6", e: "#f3d98b" },
    rows: [
      "c.........c.",
      "cc......ccc.",
      ".cbbbbbbcec.",
      ".bbbbbbbbbbc",
      ".bbbbbbbbb..",
      ".b.b...b.b..",
      ".a.a...a.a..",
    ],
  },
  "son-tinh": {
    palette: { a: "#2e2a25", b: "#6b5f52", c: "#a39583", e: "#f87171" },
    rows: [
      "...cccccc...",
      "..cbbbbbbc..",
      ".cbbbbbbbbc.",
      "cbbebbbbebbc",
      "cbbbbbbbbbbc",
      "cbbbaaaabbbc",
      ".cbbbbbbbbc.",
      "..cbb..bbc..",
      "..aa....aa..",
    ],
  },
  "lang-vuong": {
    palette: { a: "#1e2a3a", b: "#5a7894", c: "#dfe7f0", e: "#f87171" },
    scale: 2,
    rows: [
      "c.........c.",
      "cc......ccc.",
      ".cbbbbbbcec.",
      ".bbbbbbbbbbc",
      ".bbbbbbbbb..",
      ".b.b...b.b..",
      ".a.a...a.a..",
    ],
  },
  "thu-linh": {
    palette: { a: "#2d1f12", b: "#5c3d1e", c: "#3f7a2c", d: "#7cc45a", e: "#f3d98b" },
    scale: 2,
    rows: [
      "..ddcdd...",
      ".dcccccd..",
      "dccdcccdd.",
      ".dcccdcc..",
      "...bbb....",
      "..bebeb...",
      "..bbbbb...",
      ".bb.b.bb..",
      "a...a...a.",
    ],
  },
  "thanh-van-lao-thu": {
    palette: { a: "#2d1f12", b: "#5c3d1e", c: "#3f7a2c", d: "#7cc45a", e: "#f87171" },
    scale: 3,
    rows: [
      "..ddcdd...",
      ".dcccccd..",
      "dccdcccdd.",
      ".dcccdcc..",
      "...bbb....",
      "..bebeb...",
      "..bbbbb...",
      ".bb.b.bb..",
      "a...a...a.",
    ],
  },
  gem: {
    palette: { a: "#7dd3fc", b: "#e0f2fe" },
    rows: [".a.", "aba", ".a."],
  },

  // Đạn thần thông (vẽ hướng sang phải, Phaser xoay theo hướng bay).
  "proj-sword": {
    palette: { a: "#9aa6ba", b: "#ffffff", c: "#f3d98b" },
    rows: ["c.....", "cabbbb", "c....."],
  },
  "proj-water": {
    palette: { a: "#1c76bc", b: "#78ccf4", c: "#ffffff" },
    rows: ["..ab..", "aabbbc", "..ab.."],
  },
  "proj-fire": {
    palette: { a: "#cc3a1a", b: "#ffae35", c: "#fff8d6" },
    rows: [".aa.", "abbc", "abbc", ".aa."],
  },
  "proj-talisman": {
    palette: { a: "#f3d98b", b: "#cc3a1a" },
    rows: ["aaa", "aba", "aba", "aaa"],
  },
  "proj-pill": {
    palette: { a: "#357530", b: "#a8e04a", c: "#e4ffb0" },
    rows: [".a.", "abc", ".a."],
  },
  "proj-leaf": {
    palette: { a: "#357530", b: "#7cc048" },
    rows: [".bb.", "babb", ".ba."],
  },
  "item-heal": {
    palette: { a: "#f87171", b: "#fecaca", c: "#dfe7f0" },
    rows: [".cc.", ".aa.", "abba", "aaaa", ".aa."],
  },
  "item-magnet": {
    palette: { a: "#f87171", b: "#dfe7f0" },
    rows: ["a..a", "a..a", "a..a", "aaaa", "b..b"],
  },
  "item-bomb": {
    palette: { a: "#f3d98b", b: "#cc3a1a", c: "#2b2433" },
    rows: [".a..", "..c.", ".ccc", "cbcc", ".cc."],
  },
  "item-chest": {
    palette: { a: "#8e5c2c", b: "#f3d98b", c: "#4a2c14" },
    rows: ["aaaaaa", "abbbba", "cccbcc", "aaaaaa", "aaaaaa"],
  },
  "item-boss-chest": {
    palette: { a: "#c084fc", b: "#facc15", c: "#4a1a8c" },
    scale: 2,
    rows: ["aaaaaa", "abbbba", "cccbcc", "aaaaaa", "aaaaaa"],
  },
  shrine: {
    palette: { a: "#dcb47c", b: "#4fd1a1", c: "#8e6638" },
    rows: [".bb.", ".bb.", "aaaa", ".cc.", ".cc.", "aaaa"],
  },
  "proj-orb": {
    palette: { a: "#9aa6ba", b: "#ffffff" },
    rows: [".a.", "aba", ".a."],
  },
};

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

function makeDigits(scene: Phaser.Scene): void {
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

/** Vẽ mọi sprite trong ART thành texture của Phaser, khóa trùng tên. */
export function makeTextures(scene: Phaser.Scene): void {
  for (const [key, art] of Object.entries(ART)) {
    if (scene.textures.exists(key)) continue;
    const k = art.scale ?? 1;
    const w = Math.max(...art.rows.map((r) => r.length));
    const h = art.rows.length;
    const tex = scene.textures.createCanvas(key, w * k, h * k);
    if (!tex) continue;
    const ctx = tex.context;
    art.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const color = art.palette[ch];
        if (!color) return;
        ctx.fillStyle = color;
        ctx.fillRect(x * k, y * k, k, k);
      });
    });
    tex.refresh();
  }
  makeGround(scene);
  makeDigits(scene);
}

/** Ô nền 32×32: cỏ tối với vài chấm sáng, rải theo hàm băm cố định. */
function makeGround(scene: Phaser.Scene): void {
  if (scene.textures.exists("ground")) return;
  const tex = scene.textures.createCanvas("ground", 32, 32);
  if (!tex) return;
  const ctx = tex.context;
  ctx.fillStyle = "#16241a";
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 40; i++) {
    const h = Math.imul(i + 1, 2654435761) >>> 0;
    ctx.fillStyle = h % 3 === 0 ? "#2a4a2c" : "#1d3322";
    ctx.fillRect(h % 32, (h >>> 8) % 32, 1, (h >>> 16) % 3 === 0 ? 2 : 1);
  }
  tex.refresh();
}
