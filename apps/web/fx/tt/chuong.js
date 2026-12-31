// Phật chưởng vàng từ trên trời ấn xuống: bàn tay hiện giữa quầng sáng, chạm đất thì in dấu và sóng lan.
import { Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, mau, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 62;
const DOWN = 0.14;
export const meta = {
  name: "Phật chưởng",
  size: [160, 210],
  origin: [80, 138],
  reach: R,
  duration: 1.1,
  loop: false,
  options: { he: "quang", seed: 1 },
};

/** Năm ngón: gốc, đầu ngón và nửa bề ngang, tính theo cỡ bàn tay. */
const NGON = [
  [-0.3, -0.12, -0.4, -0.74, 0.12],
  [-0.09, -0.2, -0.12, -0.96, 0.13],
  [0.13, -0.2, 0.15, -0.92, 0.13],
  [0.33, -0.1, 0.42, -0.72, 0.115],
  [-0.36, 0.34, -0.74, -0.08, 0.13],
];

function xa(x, y, [x0, y0, x1, y1, w]) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const k = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - x0 - dx * k, y - y0 - dy * k) / w;
}

function banTay(p, C, cy, s, a) {
  p.shade(-s, cy - s * 1.15, s, cy + s, (px, py, q) => {
    const [x, y] = [px / s, (py - cy) / s];
    const long = Math.max(Math.abs(x) / 0.46, Math.abs(y - 0.24) / 0.46);
    const goc = Math.hypot(x / 0.5, (y - 0.24) / 0.52);
    let d = Math.max(long, goc);
    for (const n of NGON) d = Math.min(d, xa(x, y, n));
    if (d > 1) return;
    q.a = a;
    // Vòng xoáy ở lòng bàn tay.
    const v = Math.hypot(x, y - 0.26);
    if (d > 0.86) q.c = C[1];
    else if (Math.abs(v - 0.2) < 0.03 || v < 0.07) q.c = WHITE;
    else q.c = d > 0.62 ? C[3] : x + y < -0.1 ? C[5] : C[4];
  });
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= DOWN && !hit) {
        hit = true;
        lights.add(0, 0, 90, C[3], 1, 0.45);
        for (let i = 0; i < 40; i++) {
          const a = G.range(0, TAU);
          const v = G.range(80, 240);
          const c = G.pick([C[6], C[5], C[4]]);
          const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v];
          ps.spawn(P.MOTE, 0, 0, vx, vy, G.range(0.2, 0.5), c, G.range(0.6, 1.3));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const s = clamp((t - DOWN) / 0.18);
      const a = clamp((1 - t) / 0.4);
      if (s > 0) {
        ho(p, C, R * s, a, o.seed);
        nut(p, C, R, 8, o.seed, s, a);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], a, 0.6);
        vong(p, R * s * 0.8, C[3], a * 0.7, 0);
      }
      const k = clamp(t / DOWN);
      const y = -84 * (1 - k * k) + 4;
      p.beam(0, y - 90, 0, y, 26 * a, C[3], 0.22 * a);
      p.glow(0, y, 60, C[4], 0.5 * a);
      banTay(p, C, y, 40, a);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
