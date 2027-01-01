// Ngũ Lôi Ấn: lôi ấn treo giữa trời, năm đạo sét từ đáy ấn giáng cùng một chỗ.
import { P, Particles, Rng, rand } from "pixelfx";
import { bao } from "./_phap-bao.js";
import { clamp, ho, mau, nay, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 56;
const HIT = 0.14;
export const meta = {
  name: "Ngũ lôi ấn",
  size: [140, 200],
  origin: [70, 138],
  reach: R,
  duration: 0.85,
  loop: false,
  options: { seed: 1 },
};
const CHO = [
  [0, 6],
  [-38, -6],
  [36, -10],
  [-20, 26],
  [24, 24],
];

export function create(o) {
  const C = mau("loi");
  const T = mau("thuy");
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, sparks: [C[6], C[5], C[4], C[3]], haze: C[3] });
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= HIT && !hit) {
        hit = true;
        for (const [x, y] of CHO)
          for (let i = 0; i < 9; i++) {
            const g = G.range(0, TAU);
            const v = G.range(50, 150);
            const c = G.pick([C[6], C[5], T[4]]);
            ps.spawn(
              P.MOTE,
              x,
              y,
              Math.cos(g) * v,
              Math.sin(g) * v * 0.7,
              G.range(0.15, 0.4),
              c,
              1,
            );
          }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((0.8 - t) / 0.25);
      const s = clamp((t - HIT) / 0.12);
      if (s > 0) {
        ho(p, C, R * 0.9 * s, a * 0.8, o.seed);
        nut(p, C, R * 0.9, 7, o.seed, s, a);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], a, 0.5);
      } else vong(p, R * clamp(t / HIT), C[3], 0.6, 0.3);
      // Sét đổi dáng mỗi nhịp rồi tắt.
      const tat = clamp((0.42 - t) / 0.14);
      if (t >= HIT - 0.04 && tat > 0)
        CHO.forEach(([x, y], i) => {
          const nhip = Math.floor(t * 22) + i * 7;
          let [px, py] = [x * 0.35, -74];
          for (let k = 1; k <= 7; k++) {
            const u = k / 7;
            const lech = k === 7 ? 0 : (rand(o.seed, nhip, k) - 0.5) * 16;
            const nx = x * (0.35 + 0.65 * u) + lech;
            const ny = -74 + (y + 74) * u;
            p.beam(px, py, nx, ny, i ? 3.4 : 5, i ? C[3] : T[3], tat);
            p.line(px, py, nx, ny, WHITE, tat);
            [px, py] = [nx, ny];
          }
          p.glowLine(x * 0.35, -74, x, y, 9, C[3], 0.5 * tat);
          p.glow(x, y, 16, C[4], 0.9 * tat);
          p.disc(x, y, 3.5 * tat, WHITE, 1);
        });
      const an = clamp((0.62 - t) / 0.16);
      const y = -98 + (t > HIT ? 4 * Math.sin(clamp((t - HIT) / 0.16) * Math.PI) : 0);
      p.glow(0, y, 42, C[3], 0.7 * an);
      bao(p, "loi-cong-an", 0, y, Math.round(64 * nay(t, 0.12)), { a: an, trang: t < 0.04 });
      ps.draw(p);
    },
  };
}
