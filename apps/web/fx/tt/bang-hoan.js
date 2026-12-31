// Vòng băng trồi quanh người rồi vỡ: hai hàng tinh thể mọc từ trong ra, sương lạnh phủ đất.
import { crystal, Lights, P, Particles, Rng } from "pixelfx";
import { clamp, mau, nay, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 82;
export const meta = {
  name: "Băng hoàn",
  size: [196, 204],
  origin: [98, 110],
  reach: R,
  duration: 0.95,
  loop: false,
  options: { he: "thuy", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[4] });
  const lights = new Lights();
  lights.add(0, 0, 90, C[3], 0.7, 0.35);
  const cum = [
    { n: 11, d: 48, h: [16, 22], at: 0.03 },
    { n: 17, d: 72, h: [22, 32], at: 0.09 },
  ].flatMap((r) =>
    Array.from({ length: r.n }, (_, i) => {
      const a = ((i + G.range(-0.2, 0.2)) / r.n) * TAU;
      const d = r.d * G.range(0.95, 1.05);
      const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
      return { x, y, h: G.range(...r.h), lean: Math.cos(a) * 9, at: r.at };
    }),
  );
  cum.sort((a, b) => a.y - b.y);
  let t = 0;
  let vo = false;
  return {
    update(dt) {
      t += dt;
      if (t > 0.5 && !vo) {
        vo = true;
        for (const q of cum)
          for (let i = 0; i < 3; i++) {
            const c = G.pick([C[6], C[5], C[4]]);
            const [vx, vy] = [q.x * G.range(0.2, 1.4), q.y * G.range(0.2, 1.4) - 30];
            ps.spawn(P.MOTE, q.x, q.y - q.h / 2, vx, vy, G.range(0.2, 0.42), c, G.range(0.7, 1.5));
          }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const s = clamp(t / 0.18);
      const a = clamp((0.9 - t) / 0.4);
      phu(p, -R, -R, R, R, (x, y, q) => {
        const d = Math.hypot(x, y) / (R * s + 0.01);
        if (d > 1 || d < 0.3) return;
        q.c = Math.sin(Math.atan2(y, x) * 14 + d * 6) > 0.7 ? C[4] : C[3];
        q.a = a * 0.5 * (d - 0.3);
      });
      vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[5], a, 0.6);
      const D = [C[0], ...C];
      for (const q of cum) {
        const g = nay(t - q.at) * (1 - clamp((t - 0.5) / 0.1));
        if (t > q.at && g > 0.05)
          crystal(p, q.x, q.y, q.h * g, 7, q.lean * g, D, { white: g < 0.4 });
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
