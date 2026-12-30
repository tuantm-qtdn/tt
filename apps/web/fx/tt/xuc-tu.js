// Xúc tu quật dọc theo làn: chồi lên, đập thẳng xuống, nước bắn hai bên.
import { P, Particles, Rng } from "pixelfx";
import { clamp, mau, WHITE } from "./_lib.js";

const L = 170;
export const meta = {
  name: "Xúc tu quật",
  size: [190, 84],
  origin: [6, 46],
  reach: 170,
  duration: 0.9,
  loop: false,
  options: { he: "tham", seed: 3 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  for (let i = 0; i < 60; i++)
    ps.spawn(
      i % 4 ? P.MOTE : P.VAPOUR,
      G.range(4, L),
      G.range(-6, 6),
      G.range(-30, 50),
      G.sign() * G.range(30, 130),
      G.range(0.25, 0.6),
      G.pick([C[5], C[4], WHITE]),
      G.range(0.7, i % 4 ? 1.3 : 4),
      0.05,
    );
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const up = 1 - clamp(t / 0.07);
      const back = clamp((t - 0.5) / 0.32);
      const len = L * (1 - back);
      for (let x = 0; x < len; x++) {
        const u = x / L;
        const w = 12 * (1 - u) ** 0.6 + 2;
        const y = Math.sin(u * 9 - t * 10) * 4 * (0.3 + back) - up * u * 38;
        for (let k = -w; k <= w; k++) {
          const v = k / w;
          p.px(x, y + k, Math.abs(v) > 0.88 ? C[0] : v < -0.5 ? C[4] : v < 0.1 ? C[2] : C[1]);
        }
        if (x % 11 === 5 && w > 4) {
          p.disc(x, y + w * 0.45, w * 0.24, C[5], 1);
          p.px(x, y + w * 0.45, C[1]);
        }
        if (x % 12 === 0) p.glow(x, y, 18, C[3], 0.35);
      }
      if (t < 0.14) p.line(0, 14, L, 14, WHITE, 1 - t * 7);
      if (t < 0.14) p.line(0, -14, L, -14, WHITE, 1 - t * 7);
      ps.draw(p);
    },
  };
}
