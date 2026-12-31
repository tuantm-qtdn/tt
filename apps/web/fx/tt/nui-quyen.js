// Trấn Nhạc Thần Quyền: nắm đấm đá khổng lồ nện xuống, núi nhỏ dựng quanh hố, đất đá văng.
import { crystal, Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, mau, nay, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 62;
const DOWN = 0.13;
export const meta = {
  name: "Quyền núi",
  size: [170, 230],
  origin: [85, 160],
  reach: R,
  duration: 1.05,
  loop: false,
  options: { he: "tho", seed: 1 },
};

/** Nắm đấm nhìn chính diện: bốn ngón gập dọc, ngón cái vắt ngang, vệt vàng kéo lên trời; đáy ở y. */
function quyen(p, C, y, s, a) {
  const V = mau("quang");
  const at = (u, v) => [u * s, y + v * s];
  const o = (u0, v0, u1, v1, c) => p.rect(...at(u0, v0), (u1 - u0) * s, (v1 - v0) * s, c, a);
  for (let i = 0; i < 5; i++) {
    const u = -0.7 + i * 0.35;
    p.beam(...at(u, -1.5), ...at(u, -2.3 - (i % 2) * 0.35), s * 0.12, V[3], 0.5 * a);
  }
  // Mu bàn tay ló phía sau các ngón.
  p.poly(
    [at(-0.8, -1.62), at(0.7, -1.62), at(1, -1.2), at(0.95, -0.2), at(-0.95, -0.2), at(-1, -1.2)],
    C[0],
    a,
  );
  p.poly([at(-0.74, -1.54), at(0.66, -1.54), at(0.9, -1.2), at(-0.9, -1.2)], C[2], a);
  for (let i = 0; i < 4; i++) {
    const u = -0.96 + i * 0.48;
    const v = i === 0 || i === 3 ? -1.28 : -1.4;
    o(u, v, u + 0.47, -0.42, C[0]);
    o(u + 0.05, v + 0.05, u + 0.42, -0.46, C[3]);
    // Đốt trên bắt sáng, đốt dưới gập vào nên tối.
    o(u + 0.05, v + 0.05, u + 0.36, v + 0.24, C[5]);
    o(u + 0.05, v + 0.24, u + 0.16, -0.72, C[4]);
    o(u + 0.05, -0.76, u + 0.42, -0.71, C[1]);
    o(u + 0.3, v + 0.3, u + 0.42, -0.46, C[2]);
  }
  // Ngón cái vắt chéo che đốt dưới của ba ngón.
  p.beam(...at(-0.86, -0.5), ...at(0.5, -0.24), s * 0.46, C[0], a);
  p.beam(...at(-0.84, -0.5), ...at(0.47, -0.25), s * 0.34, C[3], a);
  p.beam(...at(-0.8, -0.58), ...at(0.4, -0.34), s * 0.1, C[5], a);
  o(0.34, -0.36, 0.56, -0.2, C[4]);
  const van = (...pts) =>
    p.polyline(
      pts.map(([u, v]) => at(u, v)),
      V[4],
      a,
    );
  van([-0.6, -1.5], [-0.45, -1.3], [-0.52, -1.05], [-0.3, -0.85]);
  van([0.62, -1.4], [0.5, -1.15], [0.64, -0.95], [0.55, -0.7]);
  p.glow(...at(0, -0.9), s * 1.3, V[3], 0.3 * a);
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  const nui = Array.from({ length: 9 }, (_, i) => {
    const g = (i / 9) * TAU + G.range(-0.15, 0.15);
    const [x, y] = [Math.cos(g) * R * 0.82, Math.sin(g) * R * 0.82];
    return { x, y, h: G.range(15, 27), lean: Math.cos(g) * 7 };
  }).sort((a, b) => a.y - b.y);
  let t = 0;
  let hit = false;
  const ve = (p, q) => {
    const g = nay(t - DOWN - 0.03) * (1 - clamp((t - 0.7) / 0.25));
    if (t > DOWN + 0.03 && g > 0.05)
      crystal(p, q.x, q.y, q.h * g, 13, q.lean * g, [C[0], ...C], { white: g < 0.3 });
  };
  return {
    update(dt) {
      t += dt;
      if (t >= DOWN && !hit) {
        hit = true;
        lights.add(0, 0, 80, C[4], 0.9, 0.25);
        for (let i = 0; i < 46; i++) {
          const a = G.range(0, TAU);
          const v = G.range(60, 220);
          const c = G.pick([C[4], C[3], C[2], C[1]]);
          const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v - 60];
          ps.spawn(P.MOTE, 0, 0, vx, vy, G.range(0.25, 0.6), c, G.range(1, 2.4));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const s = clamp((t - DOWN) / 0.12);
      const a = clamp((1 - t) / 0.35);
      if (s > 0) {
        ho(p, C, R * 0.95 * s, a, o.seed);
        nut(p, C, R, 9, o.seed, s, a);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[5], a, 0.6);
        vong(p, R * 0.55 * s, C[3], a * 0.6, 0);
      }
      for (const q of nui) if (q.y < 4) ve(p, q);
      const k = clamp(t / DOWN);
      const con = clamp((0.72 - t) / 0.22);
      const rung = s > 0 && t < DOWN + 0.12 ? Math.sin(t * 160) * 2 : 0;
      if (con > 0) quyen(p, C, 16 - 100 * (1 - k * k) + rung, 34, con);
      for (const q of nui) if (q.y >= 4) ve(p, q);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
