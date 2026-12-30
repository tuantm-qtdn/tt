// Hỏa liên: sen lửa ba lớp cánh nở bung rồi cháy tan. Cũng dùng cho kim liên của Phật môn.
import { Lights, P, Particles, Rng } from "pixelfx";
import { clamp, mau, nay, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 66;
export const meta = {
  name: "Hỏa liên",
  size: [160, 160],
  origin: [80, 80],
  reach: 66,
  duration: 1.2,
  loop: false,
  options: { he: "loi", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  lights.add(0, 0, 90, C[3], 1, 0.6);
  lights.add(0, 0, 40, WHITE, 1, 0.15);
  for (let i = 0; i < 50; i++) {
    const a = G.range(0, TAU);
    const v = G.range(60, 220);
    ps.spawn(
      P.EMBER,
      Math.cos(a) * 10,
      Math.sin(a) * 10,
      Math.cos(a) * v,
      Math.sin(a) * v,
      G.range(0.4, 0.95),
      G.pick([C[6], C[5], C[4]]),
      G.range(0.7, 1.3),
      G.range(0, 0.2),
    );
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((1.1 - t) / 0.45);
      p.glow(0, 0, R, C[3], 0.6 * a);
      [
        { n: 10, r: R, at: 0.1, w: 0.3 },
        { n: 8, r: 46, at: 0.05, w: 0.38 },
        { n: 6, r: 28, at: 0, w: 0.5 },
      ].forEach((l, li) => {
        const g = nay(t - l.at, 0.2);
        if (t < l.at) return;
        const spin = li * 0.3 + t * 0.3 * (li % 2 ? -1 : 1);
        phu(p, -R - 6, -R - 6, R + 6, R + 6, (x, y, q) => {
          const d = Math.hypot(x, y) / (l.r * g + 0.01);
          if (d > 1 || d < 0.12) return;
          const s = TAU / l.n;
          const f = ((((Math.atan2(y, x) - spin) % s) + s) % s) - s / 2;
          // Cánh phình ở giữa, nhọn ở đầu.
          const w = l.w * Math.sin(Math.PI * d ** 0.8) ** 0.8;
          const e = Math.abs(f) / (w + 0.001);
          if (e > 1) return;
          q.a = a;
          q.c =
            e > 0.82 || d > 0.93
              ? li === 0
                ? C[4]
                : C[5]
              : e < 0.12
                ? C[5]
                : d > 0.6
                  ? C[3]
                  : li === 2
                    ? C[4]
                    : C[2];
        });
      });
      p.disc(0, 0, 8 * a, C[5], 1);
      p.disc(0, 0, 5 * a, WHITE, 1);
      vong(p, R * clamp(t / 0.25) + 4, WHITE, clamp(1 - t * 2.2), 0.7);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
