// Bùa nổ: trận phù hiện chữ rồi bung lửa. `so` trận nhỏ nổ nối tiếp quanh trận chính.
import { Lights, P, Particles, PF, Rng } from "pixelfx";
import { chu, clamp, mau, TAU, vong, WHITE } from "./_lib.js";

const R = 62;
export const meta = {
  name: "Phù nổ",
  size: [160, 168],
  origin: [80, 92],
  reach: 62,
  duration: 1.1,
  loop: false,
  options: { he: "hoa", ve: "huyet", so: 0, seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const V = mau(o.ve);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G });
  const lights = new Lights();
  const noes = [{ x: 0, y: 0, at: 0.08, r: o.so ? 34 : 50 }];
  for (let i = 0; i < o.so; i++) {
    const a = (i / o.so) * TAU - Math.PI / 2;
    noes.push({ x: Math.cos(a) * 40, y: Math.sin(a) * 40, at: 0.12 + i * 0.05, r: 24 });
  }
  let t = 0;
  let next = 0;
  return {
    update(dt) {
      t += dt;
      while (next < noes.length && t >= noes[next].at) {
        const n = noes[next++];
        lights.add(n.x, n.y, n.r * 1.5, C[3], 1, 0.35);
        lights.add(n.x, n.y, n.r * 0.7, WHITE, 1, 0.12);
        for (let i = 0; i < n.r; i++) {
          const a = G.range(0, TAU);
          const v = G.range(0.6, 4.2) * n.r;
          ps.spawn(
            P.FIRE,
            n.x,
            n.y,
            Math.cos(a) * v,
            Math.sin(a) * v,
            G.range(0.3, 0.65),
            0,
            G.range(0.12, 0.24) * n.r,
            0,
            i % 5 ? 0 : PF.SMOKES,
          );
        }
        for (let i = 0; i < 12; i++) {
          const a = G.range(0, TAU);
          const v = G.range(2, 5) * n.r;
          ps.spawn(
            P.MOTE,
            n.x,
            n.y,
            Math.cos(a) * v,
            Math.sin(a) * v,
            G.range(0.2, 0.45),
            G.pick([V[4], C[5], WHITE]),
            1,
          );
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((0.95 - t) / 0.5);
      const e = 1 - (1 - clamp(t / 0.2)) ** 2;
      ps.draw(p);
      vong(p, R * e, t < 0.16 ? WHITE : V[4], a, 0.7);
      vong(p, (R - 9) * e, V[3], a, 0);
      if (a > 0.1)
        for (let i = 0; i < 12; i++) {
          const g = (i / 12) * TAU + t * 1.2;
          chu(
            p,
            i,
            Math.cos(g) * (R - 4.5) * e,
            Math.sin(g) * (R - 4.5) * e,
            t < 0.3 ? WHITE : V[4],
          );
        }
      for (const n of noes) {
        const k = (t - n.at) / 0.22;
        if (k > -0.6 && k < 0) chu(p, 1, n.x, n.y, V[5], o.so ? 2 : 4);
        if (k >= 0 && k < 1) vong(p, n.r * k, C[5], 1 - k, 0.6, n.x, n.y);
      }
      lights.draw(p);
    },
  };
}
