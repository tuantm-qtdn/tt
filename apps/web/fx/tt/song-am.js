// Tiếng gầm: các vòng âm nối nhau đẩy ra, bụi đất bị thổi dạt.
import { P, Particles, Rng } from "pixelfx";
import { clamp, mau, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 108;
export const meta = {
  name: "Sư tử hống",
  size: [240, 240],
  origin: [120, 120],
  reach: 108,
  duration: 1,
  loop: false,
  options: { he: "quang", seed: 2 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  for (let i = 0; i < 70; i++) {
    const a = G.range(0, TAU);
    const v = G.range(160, 420);
    ps.spawn(
      i % 3 ? P.MOTE : P.DUST,
      Math.cos(a) * 20,
      Math.sin(a) * 20,
      Math.cos(a) * v,
      Math.sin(a) * v,
      G.range(0.3, 0.7),
      i % 3 ? G.pick([C[6], C[5], C[4]]) : C[1],
      G.range(0.8, i % 3 ? 1.4 : 4),
      G.range(0, 0.2),
    );
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      p.glow(0, 0, 70, C[4], 0.9 * clamp(1 - t * 3));
      for (let i = 0; i < 5; i++) {
        const k = clamp((t - i * 0.09) / 0.42);
        if (k <= 0 || k >= 1) continue;
        const r = R * (1 - (1 - k) ** 2);
        const a = 1 - k ** 3;
        // Vòng gãy thành từng cung cho ra dáng sóng âm, mép ngoài trắng, trong tan dần.
        const w = 16 * (1 - k) + 5;
        phu(p, -r - 1, -r - 1, r + 1, r + 1, (x, y, q) => {
          const u = (r - Math.hypot(x, y)) / w;
          if (u < 0 || u > 1) return;
          const g = Math.atan2(y, x) + i * 0.3;
          if (((g / TAU) * 10 + 20) % 1 > 0.78) return;
          q.c = u < 0.18 ? WHITE : u < 0.5 ? C[5] : i % 2 ? C[4] : C[3];
          q.a = a * (1 - u * 0.8);
        });
        p.glowRing(0, 0, r, 18, C[4], 0.7 * a);
      }
      vong(p, R, C[4], clamp((0.6 - t) * 3), 0.3);
      ps.draw(p);
    },
  };
}
