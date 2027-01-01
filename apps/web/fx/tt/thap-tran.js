// Linh Lung Trấn Yêu: bảo tháp hóa lớn úp xuống, vòng phù văn khóa đất, mái tháp lần lượt sáng.
import { P, Particles, Rng } from "pixelfx";
import { bao } from "./_phap-bao.js";
import { batQuai, clamp, ho, mau, TAU, vong, WHITE } from "./_lib.js";

const R = 62;
const FALL = 0.16;
export const meta = {
  name: "Linh lung trấn yêu",
  size: [150, 240],
  origin: [75, 168],
  reach: R,
  duration: 0.95,
  loop: false,
  options: { seed: 1 },
};

export function create(o) {
  const C = mau("ngoc");
  const V = mau("quang");
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, sparks: [C[6], C[5], V[4]], haze: C[3] });
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= FALL && !hit) {
        hit = true;
        for (let i = 0; i < 44; i++) {
          const g = G.range(0, TAU);
          const v = G.range(60, 190);
          const c = G.pick([C[5], C[4], V[4]]);
          ps.spawn(
            P.MOTE,
            Math.cos(g) * 30,
            Math.sin(g) * 14,
            Math.cos(g) * v,
            Math.sin(g) * v * 0.7,
            G.range(0.2, 0.5),
            c,
            1.2,
          );
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const a = clamp((0.9 - t) / 0.3);
      const s = clamp((t - FALL) / 0.14);
      if (s > 0) {
        ho(p, C, R * s, a * 0.7, o.seed);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], a, 0.5);
        vong(p, R * 0.74 * s, V[3], a * 0.8, 0.2);
        if (a > 0.55) batQuai(p, 53 * s, t * 0.7, a > 0.8 ? C : V);
      } else vong(p, R * (1.5 - 0.5 * clamp(t / FALL)), C[3], 0.7, 0.3);
      // Cột sáng trấn áp bao quanh tháp.
      phuCot(p, C, a * s);
      const roi = clamp(t / FALL);
      const nhun = t > FALL ? 4 * Math.sin(clamp((t - FALL) / 0.16) * Math.PI) : 0;
      const y = -140 + 108 * roi * roi - nhun;
      const b = clamp((0.74 - t) / 0.2);
      if (t < FALL)
        for (const x of [-30, -10, 10, 30]) p.beam(x, y - 64, x, y - 34, 2, C[4], 0.5 * roi);
      p.glow(0, y, 54, C[3], 0.5 * b);
      bao(p, "linh-lung-thap", 0, y, 74, { a: b * clamp(t / 0.06 + 0.3) });
      // Ba tầng mái lóe từ dưới lên.
      for (let i = 0; i < 3; i++) {
        const l = 1 - Math.abs(t - FALL - 0.08 - i * 0.08) / 0.08;
        if (l > 0) p.glow(0, y + 10 - i * 17, 32 - i * 6, V[4], l * 0.9);
      }
      ps.draw(p);
    },
  };
}

function phuCot(p, C, a) {
  if (a <= 0) return;
  for (let x = -46; x <= 46; x++) {
    const e = Math.sqrt(1 - (x / 47) ** 2);
    const canh = Math.abs(x) > 42;
    for (let y = -120; y < 18 * e; y += 1)
      p.blend(x, y, canh ? C[4] : C[3], a * (canh ? 0.45 : 0.12) * clamp((y + 120) / 90));
  }
}
