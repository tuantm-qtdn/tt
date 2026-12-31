// Hậu Thổ Trấn Sơn: ấn ngọc núm hình núi giáng từ trời, in dấu son vuông xuống đất rồi tan thành bụi.
import { hex, Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, lerp, mau, nut, vong, WHITE } from "./_lib.js";

const R = 64;
export const meta = {
  name: "Sơn ấn giáng",
  size: [160, 230],
  origin: [80, 150],
  reach: 64,
  duration: 0.9,
  loop: false,
  options: { seed: 1 },
};

const FALL = 0.15;
/** Lúc ấn bắt đầu tan. Tan sớm và dấu son để mờ, vì ấn hay giáng sát người, che mất tu sĩ. */
const GONE = 0.3;
const NGOC = ["#0d2f2c", "#1c6353", "#3aa384", "#a6f0d0"].map(hex);
const VANG = ["#4a2f0c", "#8a5a17", "#d19a2e", "#ffe08a"].map(hex);
const SON = ["#3a0a0e", "#7a1719", "#c9302a", "#ff7a54"].map(hex);
const VIEN = hex("#0a090e");

/** Chữ sơn trong khung vuông, tâm (x, y), nửa cạnh h, nét w. */
function chuSon(p, x, y, h, w, c, a = 1) {
  const net = (x0, y0, x1, y1) => {
    for (let j = Math.round(y0); j < Math.round(y1); j++)
      for (let i = Math.round(x0); i < Math.round(x1); i++) p.blend(x + i, y + j, c, a);
  };
  net(-w / 2, -h, w / 2, h);
  net(-h, -h * 0.3, -h + w, h);
  net(h - w, -h * 0.3, h, h);
  net(-h, h - w, h, h);
}

/** Dấu son trên đất: khung vuông và chữ sơn, loang lổ như mực đóng. */
function dauSon(p, a) {
  const k = 34;
  for (let y = -k; y < k; y++)
    for (let x = -k; x < k; x++) {
      const m = Math.max(Math.abs(x + 0.5), Math.abs(y + 0.5));
      if (m > 30 && m < 34) p.blend(x, y, SON[2], a);
      else if (m <= 30) p.blend(x, y, SON[1], a * 0.55);
    }
  chuSon(p, 0, 0, 22, 7, SON[3], a);
}

/** Ngọn núi vàng trên núm ấn: sườn trái đón sáng, sườn phải khuất. */
function nui(p, x, y, w, h, a) {
  for (let j = -1; j <= h; j++) {
    const k = 0.6 + (Math.max(0, j) / h) * w + ((j >> 2) % 2 ? 0.8 : 0);
    const song = j > 8 ? ((j >> 2) % 3) - 1 : 0;
    for (let i = -Math.round(k) - 1; i <= Math.round(k) + 1; i++) {
      const c = i <= song ? (i < -k * 0.45 || j < h * 0.16 ? 3 : 2) : i < k * 0.6 ? 1 : 0;
      p.blend(x + i, y + j, Math.abs(i) > k || j < 0 ? VIEN : VANG[c], a);
    }
  }
}

const CHU = ["...##...", "...##...", "#..##..#", "#..##..#", "#..##..#", "#..##..#", "########"];

/** Ấn vuông nhìn chéo góc như icon; góc trước của đáy đặt tại y. */
function an(p, y, a) {
  const W = 26;
  const H = 25;
  const dinh = y - H - W;
  for (let x = -W - 1; x <= W; x++) {
    const trai = x < 0;
    const d = Math.max(0, (trai ? x + W : W - 1 - x) >> 1);
    const [lo, hi] = [dinh + W / 2 - d, dinh + W / 2 + d];
    if (x < -W || x === W) {
      for (let j = lo; j <= hi + H; j++) p.blend(x, j, VIEN, a);
      continue;
    }
    p.blend(x, lo - 1, VIEN, a);
    p.blend(x, hi + H + 1, VIEN, a);
    for (let j = lo; j <= hi; j++)
      p.blend(x, j, j < lo + 2 ? VANG[2] : j > hi - 2 ? VANG[3] : NGOC[3], a);
    const canh = x < 2 - W || x > W - 3 || x === -1 || x === 0;
    const chu = Math.floor((trai ? x + 21 : x - 5) / 2);
    for (let k = 1; k <= H; k++) {
      const son = k > H - 7;
      const khac = CHU[Math.floor((k - 3) / 2)]?.[chu] === "#";
      let c = NGOC[trai ? 2 : 1];
      if (son) c = SON[(trai ? 2 : 1) + (k < H - 4 ? 1 : 0)];
      else if (canh || k > H - 9) c = VANG[x === -1 ? 3 : trai ? 2 : 1];
      else if (khac) c = VANG[trai ? 3 : 2];
      p.blend(x, hi + k, c, a);
    }
  }
  nui(p, -10, dinh, 6, 13, a);
  nui(p, 10, dinh, 6, 13, a);
  nui(p, 0, dinh - 15, 11, 33, a);
}

export function create(o) {
  const C = mau("tho");
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, sparks: [C[6], C[5], C[4], C[2]], haze: C[3] });
  const lights = new Lights();
  const bui = (n, x, y, speed, life) => {
    for (let i = 0; i < n; i++) {
      const g = G.range(0, Math.PI * 2);
      const v = speed * G.range(0.6, 1.2);
      const [c, s] = [Math.cos(g), Math.sin(g)];
      ps.spawn(P.DUST, x(c), y(s), c * v, s * v, G.range(...life), C[2], G.range(3, 6));
    }
  };
  let t = 0;
  let hit = false;
  let gone = false;
  return {
    update(dt) {
      t += dt;
      if (t >= FALL && !hit) {
        hit = true;
        lights.add(0, 0, 90, C[4], 1, 0.35);
        bui(
          26,
          (c) => c * 34,
          (s) => s * 20,
          70,
          [0.35, 0.7],
        );
        for (let i = 0; i < 26; i++) {
          const g = G.range(0, Math.PI * 2);
          const v = G.range(80, 210);
          ps.spawn(
            P.MOTE,
            Math.cos(g) * 30,
            Math.sin(g) * 16,
            Math.cos(g) * v,
            Math.sin(g) * v,
            G.range(0.2, 0.45),
            G.pick([C[6], C[5], C[4]]),
            G.range(0.6, 1.2),
          );
        }
      }
      if (t >= GONE && !gone) {
        gone = true;
        for (let i = 0; i < 26; i++)
          ps.spawn(
            P.MOTE,
            G.range(-28, 28),
            G.range(-58, 0),
            G.range(-12, 12),
            G.range(-60, -20),
            G.range(0.3, 0.6),
            G.pick([NGOC[3], VANG[3], NGOC[2]]),
            G.range(0.6, 1.2),
          );
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const fade = clamp((0.88 - t) / 0.4);
      const s = clamp((t - FALL) / 0.16);
      if (s > 0) {
        ho(p, C, R * s, fade, o.seed);
        nut(p, C, R, 9, o.seed, s, fade);
        dauSon(p, fade * 0.45);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], fade, 0.6);
      } else {
        // Bóng ấn đậm dần trên đất, báo chỗ sắp giáng.
        const k = clamp(t / FALL);
        for (let y = -18; y <= 18; y++)
          for (let x = -34; x <= 34; x++)
            if (Math.hypot(x / 34, y / 18) < 0.5 + k * 0.5) p.blend(x, y, VIEN, 0.45 * k);
      }
      const a = clamp((GONE + 0.15 - t) / 0.15);
      const k = clamp(t / FALL);
      const nhun = t > FALL ? Math.round(3 * Math.sin(clamp((t - FALL) / 0.14) * Math.PI)) : 0;
      const y = Math.round(lerp(-70, 24, k * k)) - nhun;
      if (t < FALL)
        for (const x of [-24, -8, 8, 24]) p.beam(x, y - 78, x, y - 44, 2, C[4], 0.45 * k);
      if (a > 0) an(p, y, a * clamp(t / 0.07 + 0.3));
      ps.draw(p);
      lights.draw(p);
    },
  };
}
