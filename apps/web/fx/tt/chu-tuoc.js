// Chu Tước bổ xuống: chim lửa sải cánh lao từ trời, chạm đất thì cánh lửa quật rộng, lông rơi lả tả.
import { Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, luaDung, mau, TAU, vong, WHITE } from "./_lib.js";

const R = 46;
const DOWN = 0.2;
export const meta = {
  name: "Chu Tước",
  size: [170, 210],
  origin: [85, 150],
  reach: R,
  duration: 1.1,
  loop: false,
  options: { he: "hoa", seed: 1 },
};

/** Chim nhìn từ trước, đầu chúi xuống; k là độ vỗ cánh (-1 cụp lên, 1 quật xuống). */
function chim(p, C, y, s, k, a) {
  for (const m of [-1, 1]) {
    // Bảy lông cánh xòe từ vai, dài nhất ở giữa.
    for (let i = 6; i >= 0; i--) {
      const g = -0.95 + i * 0.27 + k * 0.45;
      const len = s * (0.8 + 0.5 * Math.sin((i / 6) * Math.PI * 0.8 + 0.5));
      const [cx, cy] = [Math.cos(g) * len * m, Math.sin(g) * len];
      const [x0, y0] = [m * s * 0.12, y - s * 0.1];
      p.beam(x0, y0, x0 + cx * 0.75, y0 + cy * 0.75, s * 0.2, C[i % 2 ? 2 : 3], a);
      p.beam(x0, y0, x0 + cx * 0.6, y0 + cy * 0.6, s * 0.1, C[4], a);
      p.line(x0, y0, x0 + cx, y0 + cy, C[5], a);
    }
    // Đuôi dài bay ngược lên trời.
    for (let i = 0; i < 3; i++) {
      const n = 14;
      for (let j = 0; j < n; j++) {
        const u = j / n;
        const x = m * (i * s * 0.16 + Math.sin(u * 4 + i) * s * 0.12);
        const ty = y - s * 0.3 - u * s * (1.7 - i * 0.3);
        p.disc(x, ty, (1 - u) * s * 0.07 + 0.6, u > 0.8 ? C[5] : C[3], a);
      }
    }
  }
  p.ellipse(0, y - s * 0.12, s * 0.17, s * 0.36, C[3], a);
  p.ellipse(0, y - s * 0.06, s * 0.1, s * 0.26, C[5], a);
  p.disc(0, y + s * 0.26, s * 0.13, C[4], a);
  p.tri(-s * 0.07, y + s * 0.34, s * 0.07, y + s * 0.34, 0, y + s * 0.54, C[6], a);
  p.dot(-s * 0.06, y + s * 0.26, C[0], a);
  p.dot(s * 0.06, y + s * 0.26, C[0], a);
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[2] });
  const lights = new Lights();
  const long = Array.from({ length: 9 }, () => ({
    x: G.range(-44, 44),
    y: G.range(-70, -30),
    v: G.range(50, 90),
    g: G.range(0, TAU),
  }));
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= DOWN && !hit) {
        hit = true;
        lights.add(0, 0, 90, C[3], 1, 0.4);
        for (let i = 0; i < 36; i++) {
          const a = G.range(0, TAU);
          const v = G.range(60, 210);
          const c = G.pick([C[6], C[5], C[4], C[3]]);
          const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v - 40];
          ps.spawn(P.MOTE, 0, 0, vx, vy, G.range(0.25, 0.6), c, G.range(0.7, 1.6));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const s = clamp((t - DOWN) / 0.14);
      const a = clamp((1.02 - t) / 0.35);
      if (s > 0) {
        ho(p, C, R * s, a, o.seed);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], a, 0.6);
        for (let i = 0; i < 11; i++) {
          const g = (i / 11) * TAU + 0.3;
          const d = R * 0.8 * s;
          const h = 17 * a * (0.7 + 0.5 * Math.sin(i * 2.4 + t * 9));
          luaDung(p, C, Math.cos(g) * d, Math.sin(g) * d, h, 5, t, i);
        }
      }
      const k = clamp(t / DOWN);
      const con = clamp((0.62 - t) / 0.24);
      if (con > 0) {
        const y = -22 - 88 * (1 - k * k);
        p.glow(0, y, 60, C[3], 0.6 * con);
        chim(p, C, y, 42 + 14 * s, s > 0 ? Math.min(1, s * 1.6) : -0.7, con);
      }
      if (s > 0)
        for (const q of long) {
          const y = q.y + (t - DOWN) * q.v;
          if (y > 10) continue;
          const x = q.x + Math.sin(t * 6 + q.g) * 6;
          const n = Math.sin(t * 6 + q.g) * 4;
          p.beam(x - n, y - 5, x + n, y + 5, 3, C[3], a);
          p.line(x - n, y - 5, x + n, y + 5, C[5], a);
        }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
