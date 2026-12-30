// Một cụm gai đâm lên từ đất rồi rút xuống: rễ, xương.
import { P, Particles, Rng } from "pixelfx";
import { clamp, khoi, mau, nay, nut, vong, WHITE } from "./_lib.js";

const R = 30;
export const meta = {
  name: "Gai trồi",
  size: [84, 96],
  origin: [42, 66],
  reach: 30,
  duration: 1,
  loop: false,
  options: { he: "moc", kieu: "re", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  for (let i = 0; i < 18; i++)
    ps.spawn(
      i % 3 ? P.MOTE : P.DUST,
      G.range(-12, 12),
      0,
      G.range(-90, 90),
      -G.range(30, 150),
      G.range(0.25, 0.6),
      i % 3 ? G.pick([C[5], C[4]]) : C[1],
      G.range(0.7, i % 3 ? 1.2 : 4),
    );
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const melt = clamp((t - 0.62) / 0.3);
      nut(p, C, R, 6, o.seed, clamp(t / 0.08), 1 - melt);
      if (t < 0.2) vong(p, R * clamp(t / 0.14), WHITE, 1 - t * 4, 0.5);
      p.glow(0, -10, 32, C[3], 0.5 * (1 - melt));
      for (const [x, y, h, l] of [
        [-9, -6, 30, -6],
        [10, -5, 32, 7],
        [0, 0, 46, 3],
        [-16, 6, 22, -9],
        [15, 7, 24, 9],
      ])
        khoi(p, o.kieu, C, x, y, h, l, nay(t - Math.abs(x) * 0.002, 0.09), melt, t, x);
      ps.draw(p);
    },
  };
}
