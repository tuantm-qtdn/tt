// Phi kiếm đang bay: lưỡi, chắn tay, tua và vệt kiếm quang.
import { hat, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Phi kiếm",
  size: [96, 36],
  origin: [56, 18],
  duration: 0.5,
  loop: true,
  options: { he: "thep", dai: 30, doi: 1 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const L = o.dai;
  const u = t / 0.5;
  for (let i = 0; i < o.doi; i++) {
    const y = (i - (o.doi - 1) / 2) * 9;
    const x = -Math.abs(i - (o.doi - 1) / 2) * 9;
    const tail = 34 + 4 * Math.sin(u * TAU + i);
    for (let k = -2; k <= 2; k++)
      p.line(
        x - 8,
        y + k,
        x - 8 - tail + Math.abs(k) * 9,
        y,
        k === 0 ? C[5] : C[3],
        (v) => (1 - v) * 0.8,
      );
    p.beam(x, y, x + L - 6, y, 6, C[2]);
    p.beam(x, y, x + L - 5, y, 4, C[4]);
    p.line(x, y - 1, x + L - 4, y - 1, C[5]);
    p.line(x, y, x + L, y, WHITE);
    p.line(x, y + 1, x + L - 4, y + 1, C[2]);
    p.beam(x, y - 6, x, y + 6, 2, C[4]);
    p.line(x - 1, y - 4, x - 1, y + 4, C[2]);
    p.line(x - 7, y, x, y, C[1]);
    p.px(x - 8, y, C[5]);
    p.glow(x + L, y, 10, C[5], 0.7);
    p.glow(x + L / 2, y, 14, C[3], 0.45);
  }
  hat(10, t, 0.5, 3, (k, r) => p.dot(-6 - k * 34, (r(1) - 0.5) * 12 * o.doi, C[5], 1 - k));
}
