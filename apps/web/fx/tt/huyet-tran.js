// Vòng máu dưới chân boss: mạch máu chảy ngược về tâm.
import { chu, clamp, hat, mau, nut, TAU, vong, WHITE } from "./_lib.js";

const R = 92;
export const meta = {
  name: "Huyết giới",
  size: [208, 216],
  origin: [104, 112],
  reach: 92,
  duration: 2,
  loop: true,
  options: { he: "huyet" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 2;
  p.disc(0, 0, R, C[1], (d) => 0.45 + 0.25 * d);
  nut(p, C, R, 9, 6, 1, 0.6 + 0.3 * Math.sin(u * TAU * 2));
  for (let i = 0; i < 3; i++) vong(p, R * (1 - ((u + i / 3) % 1)), C[3], 0.8, 0.2);
  vong(p, R, C[5], 1, 0.6);
  vong(p, R - 14, C[3], 0.9, 0);
  for (let i = 0; i < 16; i++) {
    const a = (u * TAU) / 16 + (i / 16) * TAU;
    chu(p, i, Math.cos(a) * (R - 7), Math.sin(a) * (R - 7), i % 4 === 0 ? WHITE : C[4]);
  }
  hat(60, t, 2, 8, (k, r) => {
    const a = r(1) * TAU + k * 1.2;
    const d = R * (1 - k) * (0.6 + 0.4 * r(2));
    p.disc(
      Math.cos(a) * d,
      Math.sin(a) * d - k * 12,
      1 + r(3) * 1.2,
      r(4) < 0.25 ? C[5] : C[3],
      clamp(k * 6),
    );
  });
  p.glow(0, 0, 50, C[3], 0.5);
}
