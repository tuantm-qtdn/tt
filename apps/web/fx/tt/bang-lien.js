// Băng liên: sen băng trồi lên giữa vòng sương giá, gai băng đâm ra bốn phía rồi vỡ vụn.
import { Lights, P, Particles, Rng } from "pixelfx";
import { clamp, mau, nay, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 64;
export const meta = {
  name: "Băng liên",
  size: [156, 156],
  origin: [78, 78],
  reach: R,
  duration: 1,
  loop: false,
  // `tang` là số tầng cánh: chiêu gốc hai tầng, hợp kích bốn tầng kèm hoa tuyết.
  options: { he: "thuy", tang: 2, seed: 1 },
};

/** Tinh thể băng dài từ tâm ra: nửa sáng nửa tối, sống giữa trắng. */
function gai(p, C, g, r0, r1, w, a) {
  const [c, s] = [Math.cos(g), Math.sin(g)];
  const L = r1 - r0;
  if (L < 2) return;
  const m = r1 + 2;
  phu(p, -m, -m, m, m, (x, y, q) => {
    const u = (x * c + y * s - r0) / L;
    if (u < 0 || u > 1) return;
    const v = -x * s + y * c;
    const half = w * (u < 0.35 ? 0.45 + (u / 0.35) * 0.55 : (1 - u) / 0.65);
    if (Math.abs(v) > half) return;
    q.a = a;
    q.c = Math.abs(v) < 0.7 ? WHITE : Math.abs(v) > half - 1 ? C[2] : v < 0 ? C[5] : C[3];
  });
}

/** Hoa tuyết sáu nhánh. */
function hoaTuyet(p, C, r, spin, a) {
  for (let i = 0; i < 6; i++) {
    const g = spin + (i / 6) * TAU;
    const at = (d, o = 0, t = 0) => [
      Math.cos(g) * d + Math.cos(g + o) * t,
      Math.sin(g) * d + Math.sin(g + o) * t,
    ];
    p.line(...at(0), ...at(r), C[6], a);
    for (const d of [0.4, 0.62, 0.82])
      for (const o of [-1, 1]) p.line(...at(r * d), ...at(r * d, o, r * (1 - d) * 0.6), C[5], a);
  }
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  lights.add(0, 0, 80, C[3], 0.9, 0.5);
  lights.add(0, 0, 36, WHITE, 0.9, 0.15);
  for (let i = 0; i < 30 + o.tang * 8; i++) {
    const a = G.range(0, TAU);
    const v = G.range(50, 190);
    ps.spawn(
      P.MOTE,
      Math.cos(a) * 12,
      Math.sin(a) * 12,
      Math.cos(a) * v,
      Math.sin(a) * v,
      G.range(0.3, 0.75),
      G.pick([C[6], C[5], C[4]]),
      G.range(0.6, 1.2),
      G.range(0, 0.2),
    );
  }
  const n = 6 + o.tang;
  const rays = Array.from({ length: n }, (_, i) => ({
    g: ((i + G.range(-0.2, 0.2)) / n) * TAU,
    r: R * G.range(0.8, 0.98),
    w: G.range(4, 6),
  }));
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((0.95 - t) / 0.35);
      const no = nay(t, 0.16);
      // Sương giá loang trên đất.
      phu(p, -R, -R, R, R, (x, y, q) => {
        const d = Math.hypot(x, y) / (R * clamp(t / 0.12));
        if (d > 1) return;
        q.c = d > 0.9 ? C[4] : C[2];
        q.a = a * (d > 0.9 ? 0.7 : 0.28 + d * 0.2);
      });
      for (const r of rays) gai(p, C, r.g, 14, r.r * no, r.w, a);
      for (let l = 0; l < o.tang; l++) {
        const at = 0.04 + l * 0.05;
        if (t < at) continue;
        const g = nay(t - at, 0.18);
        const r = (o.tang > 2 ? 50 : 38) * (1 - l / (o.tang + 0.6)) * g;
        const k = 8 - Math.min(l, 2);
        for (let i = 0; i < k; i++)
          gai(p, C, ((i + (l % 2) / 2) / k) * TAU + 0.2, 2, r, r * 0.26 + 1, a);
      }
      if (o.tang > 2) hoaTuyet(p, C, R * 0.94 * no, t * 0.5, a);
      p.disc(0, 0, 5 * a, C[5], 1);
      p.disc(0, 0, 3 * a, WHITE, 1);
      vong(p, R * clamp(t / 0.2), WHITE, clamp(1 - t * 2.4), 0.6);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
