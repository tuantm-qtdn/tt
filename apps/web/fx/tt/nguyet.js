// Nhát chém vành trăng quét hết cung `span`, mũi chạy trước, thân mờ dần phía sau.
import { P, Particles, Rng } from "pixelfx";
import { clamp, mau, phu, WHITE } from "./_lib.js";

const R = 104;
export const meta = {
  name: "Bán nguyệt",
  size: [232, 232],
  origin: [116, 116],
  reach: 104,
  duration: 0.8,
  loop: false,
  options: { he: "xuong", span: Math.PI, seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const SWEEP = 0.2;
  const head = (t) => -o.span / 2 + o.span * clamp(t / SWEEP);
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (t < SWEEP)
        for (let i = 0; i < 2; i++) {
          const a = head(t);
          const d = G.range(50, R);
          const v = G.range(40, 160);
          ps.spawn(
            P.MOTE,
            Math.cos(a) * d,
            Math.sin(a) * d,
            Math.cos(a + 1) * v,
            Math.sin(a + 1) * v,
            G.range(0.2, 0.5),
            G.pick([C[6], C[5], C[4]]),
            G.range(0.6, 1.2),
          );
        }
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const h = head(t);
      const fade = clamp((0.74 - t) / 0.34);
      phu(p, -R - 2, -R - 2, R + 2, R + 2, (x, y, out) => {
        const d = Math.hypot(x, y);
        if (d > R || d < 26) return;
        const a = Math.atan2(y, x);
        let lag = h - a;
        if (o.span > 6) lag = ((lag % 6.2832) + 6.2832) % 6.2832;
        if (lag < 0 || a < -o.span / 2) return;
        const u = lag / o.span;
        // Dày nhất ở giữa cung, thuôn hai đầu.
        const w = (R - 26) * (0.18 + 0.82 * Math.sin(Math.PI * clamp(u * 0.9 + 0.08)));
        const q = (R - d) / w;
        if (q > 1) return;
        out.a = fade * (1.15 - q * 0.6) * (1 - u * 0.3);
        out.c =
          q < 0.07 || (lag < 0.12 && t < SWEEP)
            ? WHITE
            : q < 0.2
              ? C[5]
              : q < 0.42
                ? C[4]
                : q < 0.7
                  ? C[3]
                  : C[2];
      });
      for (let i = 0; i < 14; i++) {
        const a = h - (i / 14) * o.span * clamp(t / SWEEP);
        p.glow(Math.cos(a) * (R - 8), Math.sin(a) * (R - 8), 24, C[4], 0.35 * fade);
      }
      ps.draw(p);
    },
  };
}
