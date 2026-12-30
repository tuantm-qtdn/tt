// Luồng phun hình quạt, lặp: độc, lửa. Mép luồng trùng mép vùng đòn.
import { clamp, hat, mau, WHITE } from "./_lib.js";

const L = 150;
export const meta = {
  name: "Phun hình quạt",
  size: [176, 176],
  origin: [12, 88],
  reach: 150,
  duration: 1,
  loop: true,
  options: { he: "doc", half: 0.46 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  hat(90, t, 1, 4, (k, r) => {
    const a = (r(1) * 2 - 1) * o.half * 0.92;
    const d = 6 + k * (L - 14);
    const s = 2 + k * 11;
    const [x, y] = [Math.cos(a) * d, Math.sin(a) * d + Math.sin(k * 9 + r(2) * 6) * 3 * k];
    const al = clamp(k * 8) * (1 - k) ** 0.6;
    p.disc(x, y, s, k < 0.3 ? C[4] : k < 0.65 ? C[3] : C[2], 0.42 * al);
    p.disc(x - s * 0.3, y - s * 0.35, s * 0.5, k < 0.4 ? C[5] : C[4], 0.4 * al);
  });
  hat(60, t, 1, 9, (k, r) => {
    const a = (r(1) * 2 - 1) * o.half;
    const d = 8 + k * (L - 8);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    p.line(c * d, s * d, c * (d - 7), s * (d - 7), r(2) < 0.4 ? WHITE : C[5], 1 - k);
  });
  for (let i = 1; i < 6; i++) p.glow(i * 24, 0, 10 + i * 8, C[3], 0.3);
  p.glow(4, 0, 18, C[5], 0.8);
}
