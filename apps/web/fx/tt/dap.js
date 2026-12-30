// Đòn nện xuống đất: chớp trắng, sóng chấn chạy tới đúng mép vùng đòn, đất nứt, khối của hệ trồi lên.
import { bolt, Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, khoi, mau, nay, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 100;
export const meta = {
  name: "Boss nện đất",
  size: [240, 260],
  origin: [120, 150],
  reach: 100,
  duration: 1.4,
  loop: false,
  options: { he: "tho", kieu: "da", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, sparks: [C[6], C[5], C[4], C[2]], haze: C[3] });
  const lights = new Lights();
  lights.add(0, 0, 130, C[3], 1, 0.5);
  lights.add(0, 0, 60, WHITE, 1, 0.16);
  const rows = [
    { n: 1, d: 4, h: [78, 84], at: 0.02 },
    { n: 5, d: 32, h: [48, 60], at: 0.05 },
    { n: 8, d: 64, h: [28, 38], at: 0.11 },
    { n: 12, d: 88, h: [15, 22], at: 0.17 },
  ];
  const pieces = rows.flatMap((r) =>
    Array.from({ length: r.n }, (_, i) => {
      const a = ((i + G.range(-0.2, 0.2)) / r.n) * TAU;
      const d = r.d * G.range(0.88, 1.06);
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        h: G.range(...r.h),
        lean: Math.cos(a) * 9,
        at: r.at + G.range(0, 0.04),
        seed: G.range(0, 9),
      };
    }),
  );
  pieces.sort((a, b) => a.y - b.y);
  for (let i = 0; i < 46; i++) {
    const a = G.range(0, TAU);
    const v = G.range(90, 330);
    ps.spawn(
      P.MOTE,
      0,
      0,
      Math.cos(a) * v,
      Math.sin(a) * v,
      G.range(0.25, 0.6),
      G.pick([C[6], C[5], C[4]]),
      G.range(0.6, 1.3),
    );
  }
  for (let i = 0; i < 26; i++) {
    const a = G.range(0, TAU);
    const d = G.range(30, 96);
    ps.spawn(
      P.DUST,
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.cos(a) * 40,
      Math.sin(a) * 40 - 12,
      G.range(0.5, 1),
      C[1],
      G.range(3, 6),
      (d / R) * 0.14,
    );
  }
  const bolts = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU;
    const [x, y] = i ? [Math.cos(a) * 55, Math.sin(a) * 55] : [0, 0];
    return bolt(G, x + G.range(-14, 14), y - 105, x, y);
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const fade = clamp((1.3 - t) / 0.45);
      const wave = 1 - (1 - clamp(t / 0.24)) ** 3;
      p.glow(0, 0, R, C[2], 0.5 * fade);
      ho(p, C, R * clamp(t / 0.12), fade, o.seed);
      if (t < 0.1)
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          const l = R * (i % 2 ? 0.45 : 0.85);
          p.beam(0, 0, Math.cos(a) * l, Math.sin(a) * l, 4, i % 2 ? WHITE : C[5]);
        }
      if (t < 0.1) p.disc(0, 0, R * 0.26, WHITE, 1);
      nut(p, C, R, 11, o.seed, clamp(t / 0.12), fade);
      vong(p, R * wave, t < 0.2 ? WHITE : C[5], fade, 0.8);
      vong(p, R * wave - 3, C[4], fade * 0.8, 0);
      vong(p, R * clamp((t - 0.08) / 0.3) * 0.82, C[3], fade * 0.7, 0.3);
      if (o.kieu === "set") {
        if (t < 0.34)
          bolts.forEach((b, i) => {
            if (t < i * 0.04 || Math.floor(t * 28 + i) % 3 === 2) return;
            p.polyline(
              b.map(([x, y]) => [x + 1, y]),
              C[3],
            );
            p.polyline(b, WHITE);
            for (let k = 0; k < b.length; k += 3) p.glow(b[k][0], b[k][1], 13, C[3], 0.4);
          });
      } else
        for (const q of pieces)
          if (t > q.at)
            khoi(
              p,
              o.kieu,
              C,
              q.x,
              q.y,
              q.h,
              q.lean,
              nay(t - q.at),
              clamp((t - 0.72 - q.at) / 0.4),
              t,
              q.seed,
            );
      ps.draw(p);
      lights.draw(p);
    },
  };
}
