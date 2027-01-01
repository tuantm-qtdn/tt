// Phiên Thiên Phúc Địa: ấn lật úp giữa trời, nện ngọn núi xuống trước, mặt đất vỡ thành mảng hất lên.
import { P, Particles, rand, Rng } from "pixelfx";
import { bao } from "./_phap-bao.js";
import { clamp, ho, mau, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 78;
const FALL = 0.24;
export const meta = {
  name: "Phiên thiên phúc địa",
  size: [184, 250],
  origin: [92, 156],
  reach: R,
  duration: 0.95,
  loop: false,
  options: { seed: 2 },
};

export function create(o) {
  const C = mau("tho");
  const N = mau("ngoc");
  const V = mau("quang");
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, sparks: [C[6], C[5], V[4]], haze: C[3] });
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= FALL && !hit) {
        hit = true;
        for (let i = 0; i < 34; i++) {
          const g = G.range(0, TAU);
          const v = G.range(50, 110);
          ps.spawn(
            P.DUST,
            Math.cos(g) * 30,
            Math.sin(g) * 20,
            Math.cos(g) * v,
            Math.sin(g) * v,
            G.range(0.3, 0.6),
            C[2],
            G.range(3, 7),
          );
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((0.9 - t) / 0.35);
      const s = clamp((t - FALL) / 0.16);
      if (s > 0) {
        ho(p, C, R * s, a, o.seed);
        nut(p, N, R, 11, o.seed, s, a);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : V[4], a, 0.6);
        vong(p, R * 0.66 * s, C[4], a * 0.7, 0.2);
        mang(p, C, t - FALL, a, o.seed);
      } else vong(p, R * (0.4 + 0.6 * clamp(t / FALL)), V[3], 0.7, 0.3);
      // Ấn hiện ngửa, lật nửa vòng rồi cắm xuống.
      const k = clamp(t / FALL);
      const lat = clamp(t / 0.15);
      const roi = clamp((t - 0.1) / (FALL - 0.1));
      const y = -112 + 82 * roi * roi;
      const b = clamp((0.56 - t) / 0.16);
      const goc = Math.PI * lat * lat * (3 - 2 * lat);
      p.glow(0, y, 56, N[3], 0.55 * b);
      if (roi > 0 && roi < 1)
        for (const x of [-32, -12, 12, 32]) p.beam(x, y - 70, x, y - 34, 2.4, V[4], 0.6);
      bao(p, "phien-thien-an", 0, y, Math.round(60 + 32 * k), {
        goc,
        a: b * clamp(t / 0.06 + 0.2),
      });
      if (s > 0 && s < 0.6) p.glow(0, 0, 60, V[5], 1 - s);
      ps.draw(p);
    },
  };
}

/** Mảng đất bật lên quanh tâm, xoay rồi rơi lại. */
function mang(p, C, t, a, seed) {
  for (let i = 0; i < 12; i++) {
    const r = (n) => rand(seed, i, n);
    const g = ((i + r(1) * 0.6) / 12) * TAU;
    const d = 30 + 40 * clamp(t / 0.35) * (0.6 + 0.4 * r(2));
    const cao = Math.max(0, 30 * Math.sin(clamp(t / (0.32 + 0.1 * r(3))) * Math.PI)) * (0.6 + r(4));
    const x = Math.cos(g) * d;
    const y = Math.sin(g) * d * 0.8;
    const k = 4 + r(5) * 5;
    const q = g + t * 7 * (r(6) - 0.5);
    const at = (gg, kk) => [x + Math.cos(q + gg) * kk, y - cao + Math.sin(q + gg) * kk * 0.7];
    p.disc(x, y, k * 0.7, C[0], a * 0.4);
    const goc = [at(0, k), at(1.3, k * 0.8), at(2.6, k), at(4.1, k * 0.75), at(5.2, k * 0.9)];
    p.poly(
      goc.map(([u, v]) => [u, v + 3]),
      C[0],
      a,
    );
    p.poly(goc, C[3], a);
    p.line(...goc[2], ...goc[3], C[5], a);
  }
}
