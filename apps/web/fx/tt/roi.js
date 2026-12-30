// Một vật lớn từ trên trời cắm xuống: kiếm, lông phượng, đạo lôi.
import { bolt, Lights, P, Particles, Rng } from "pixelfx";
import { clamp, ho, kiemCam, luaDung, mau, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 38;
export const meta = {
  name: "Giáng xuống",
  size: [100, 170],
  origin: [50, 124],
  reach: 38,
  duration: 1,
  loop: false,
  options: { he: "kim", kieu: "kiem", seed: 1 },
};

function longVu(p, C, x, y, h) {
  for (let i = 0; i <= h; i++) {
    const u = i / h;
    const w = 6 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7;
    const cx = x + Math.sin(u * 2.4) * 5;
    for (let k = -w; k <= w; k++)
      p.px(
        cx + k,
        y - i + Math.abs(k) * 0.7,
        Math.abs(k) > w - 1.4 ? C[2] : i % 4 === 0 ? C[3] : C[4],
      );
    p.px(cx, y - i, C[6]);
  }
  p.glow(x, y - h / 2, h * 0.6, C[3], 0.5);
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  const FALL = 0.1;
  const set = o.kieu === "set";
  const bolts = [0, 1, 2].map(() => bolt(G, G.range(-12, 12), -120, 0, 0));
  let t = 0;
  let hit = false;
  return {
    update(dt) {
      t += dt;
      if (t >= (set ? 0 : FALL) && !hit) {
        hit = true;
        lights.add(0, 0, 60, C[3], 1, 0.4);
        lights.add(0, -4, 26, WHITE, 1, 0.14);
        for (let i = 0; i < 24; i++) {
          const a = G.range(0, TAU);
          const v = G.range(50, 170);
          ps.spawn(
            P.MOTE,
            0,
            0,
            Math.cos(a) * v,
            Math.sin(a) * v,
            G.range(0.2, 0.5),
            G.pick([C[6], C[5], C[4]]),
            G.range(0.5, 1.1),
          );
        }
        for (let i = 0; i < 8; i++) {
          const a = G.range(0, TAU);
          ps.spawn(
            P.DUST,
            0,
            0,
            Math.cos(a) * 50,
            Math.sin(a) * 36,
            G.range(0.4, 0.8),
            C[1],
            G.range(2, 4),
          );
        }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const fade = clamp((0.95 - t) / 0.35);
      const s = clamp((t - (set ? 0 : FALL)) / 0.16);
      if (s > 0) {
        ho(p, C, R * s, fade, o.seed);
        nut(p, C, R, 7, o.seed, s, fade);
        vong(p, R * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], fade, 0.6);
      }
      const y = set ? 0 : -110 * (1 - clamp(t / FALL));
      if (o.kieu === "kiem") {
        if (t < FALL) p.beam(0, y - 80, 0, y - 20, 5, C[4], 0.5);
        kiemCam(p, C, 0, y, 58, fade);
      } else if (o.kieu === "long") {
        if (t < 0.3) longVu(p, C, 0, y, 44);
        if (t > FALL) {
          const k = clamp((t - FALL) / 0.1) * clamp((0.85 - t) / 0.3);
          for (const [dx, h] of [
            [-14, 22],
            [13, 26],
            [0, 46],
          ])
            if (k > 0.05) luaDung(p, C, dx, 2, h * k, 8, t, dx);
        }
      } else if (t < 0.36 && Math.floor(t * 30) % 4 !== 3) {
        const b = bolts[Math.floor(t * 14) % 3];
        p.polyline(
          b.map(([x, yy]) => [x - 1, yy]),
          C[4],
        );
        p.polyline(
          b.map(([x, yy]) => [x + 1, yy]),
          C[4],
        );
        p.polyline(b, WHITE);
        for (let k = 0; k < b.length; k += 3) p.glow(b[k][0], b[k][1], 16, C[3], 0.5);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
