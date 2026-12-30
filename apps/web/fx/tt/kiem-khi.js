// Kiếm khí hình trăng khuyết đang bay.
import { clamp, hat, mau, phu, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Kiếm khí",
  size: [64, 60],
  origin: [36, 30],
  duration: 0.5,
  loop: true,
  options: { he: "kim" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.5;
  phu(p, -34, -28, 26, 28, (x, y, q) => {
    const w = 26;
    const v = y / w;
    if (Math.abs(v) >= 1) return;
    const front = 16 * Math.sqrt(1 - v * v) + 2;
    const d = front - x;
    const thick = 13 * (1 - v * v) + 1 + 2 * Math.sin(u * TAU + y * 0.5);
    if (d < 0 || d > thick * 2) return;
    q.a = clamp(1 - (d - thick * 0.6) / thick);
    q.c = d < 2 ? WHITE : d < 4 ? C[5] : d < 8 ? C[4] : C[3];
  });
  p.glow(8, 0, 26, C[4], 0.6);
  hat(12, t, 0.5, 6, (k, r) => {
    const y = (r(1) - 0.5) * 44;
    p.line(-k * 28, y, -k * 28 + 6, y, C[5], 1 - k);
  });
}
