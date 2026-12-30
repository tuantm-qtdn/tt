// Thị huyết ma trảo: hai bàn vuốt máu khép chéo vào nhau, năm rạch mỗi bên.
import { Lights, P, Particles, Rng } from "pixelfx";
import { clamp, mau, vong, WHITE } from "./_lib.js";

export const meta = {
  name: "Ma trảo",
  size: [136, 124],
  origin: [68, 62],
  reach: 58,
  duration: 0.85,
  loop: false,
  options: { he: "huyet", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3], ground: () => 50 });
  const lights = new Lights();
  let t = 0;
  const done = [false, false];
  return {
    update(dt) {
      t += dt;
      [0.02, 0.16].forEach((at, i) => {
        if (t < at || done[i]) return;
        done[i] = true;
        lights.add(0, 0, 70, C[3], 1, 0.35);
        for (let k = 0; k < 22; k++)
          ps.spawn(
            P.MOTE,
            G.range(-34, 34),
            G.range(-26, 26),
            (i ? -1 : 1) * G.range(40, 180),
            G.range(-40, 160),
            G.range(0.2, 0.5),
            G.pick([C[4], C[5], C[3]]),
            G.range(0.7, 1.4),
          );
      });
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      vong(p, 58, C[2], clamp((0.7 - t) * 2) * 0.6, 0.3);
      [0.02, 0.16].forEach((at, i) => {
        const s = i ? -1 : 1;
        const g = clamp((t - at) / 0.09);
        const a = clamp((at + 0.6 - t) / 0.4);
        if (g <= 0 || a <= 0) return;
        for (let f = -2; f <= 2; f++) {
          const len = 1 - Math.abs(f) * 0.13;
          for (let v = 0; v <= g; v += 0.012) {
            const y = (-52 + v * 104) * len;
            const x = s * (f * 13 + 22 * Math.sin(v * Math.PI) - 12 - (v - 0.5) * 26);
            const w = 3.4 * Math.sin(Math.PI * v) * a;
            p.rect(x - w - 0.8, y, w * 2 + 1.6, 1.6, C[2], a);
            p.rect(x - w * 0.6, y, w * 1.2, 1.4, t - at < 0.12 ? WHITE : C[4], a);
          }
        }
        p.glow(0, 0, 54, C[3], 0.6 * a);
      });
      ps.draw(p);
      lights.draw(p);
    },
  };
}
