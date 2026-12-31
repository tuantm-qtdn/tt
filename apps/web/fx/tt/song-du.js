// Đợt sóng dữ lao thẳng sang phải: đầu sóng cuộn, thân nước dài phía sau tan dần.
import { P, Particles, Rng } from "pixelfx";
import { clamp, mau, phu, WHITE } from "./_lib.js";

const L = 150;
const RUN = 0.32;
export const meta = {
  name: "Sóng dữ",
  size: [184, 76],
  origin: [12, 40],
  reach: L,
  duration: 0.75,
  loop: false,
  options: { he: "thuy", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[4] });
  const dau = () => L * (1 - (1 - clamp(t / RUN)) ** 1.6);
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (t < RUN)
        for (let i = 0; i < 3; i++) {
          const vx = G.range(-30, 90);
          const c = G.pick([C[6], C[5], C[4]]);
          const y = G.range(-20, 20);
          ps.spawn(P.MOTE, dau(), y, vx, y * 3, G.range(0.2, 0.45), c, G.range(0.6, 1.4));
        }
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const h = dau();
      const fade = clamp((0.72 - t) / 0.36);
      phu(p, 0, -30, h + 2, 30, (x, y, q) => {
        const u = x / L;
        const w = 9 + 17 * clamp(u * 1.5);
        const vien = w + 2.5 * Math.sin(x * 0.16 - t * 26);
        const v = Math.abs(y) / vien;
        const mui = h - 12 * v * v - x;
        if (v > 1 || mui < 0) return;
        const van = Math.sin(x * 0.2 + Math.sin(y * 0.3) * 1.6 - t * 34);
        q.a = fade * clamp(0.25 + u * 1.2) * (v > 0.85 ? 0.8 : 1);
        q.c = mui < 3 ? WHITE : mui < 7 ? C[5] : v > 0.82 ? C[5] : van > 0.6 ? C[4] : C[3];
        if (mui > 7 && van < -0.5) q.c = C[2];
      });
      if (t < RUN + 0.08) for (const y of [-16, 0, 16]) p.glow(h - 6, y, 18, C[4], 0.5 * fade);
      ps.draw(p);
    },
  };
}
