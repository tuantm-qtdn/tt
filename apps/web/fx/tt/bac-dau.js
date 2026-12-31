// Trúng Thất Tinh Kiếm Trận: chòm Bắc Đẩu sáng lên từng sao rồi chém một vệt qua.
import { clamp, mau, vong, WHITE } from "./_lib.js";

export const meta = {
  name: "Bắc Đẩu",
  size: [92, 92],
  origin: [46, 46],
  reach: 32,
  duration: 0.6,
  loop: false,
  options: { he: "tham" },
};
const SAO = [
  [-30, 14],
  [-19, 6],
  [-9, 5],
  [2, -1],
  [6, -15],
  [24, -18],
  [22, -4],
];

export function draw(p, t, o) {
  const C = mau(o.he);
  const V = mau("quang");
  const a = clamp((0.56 - t) / 0.25);
  p.glow(0, 0, 40, C[3], 0.7 * a * clamp(1 - t * 2));
  vong(p, 32 * clamp(t / 0.14), C[3], a * 0.6, 0.3);
  const len = t / 0.03;
  for (let i = 0; i < SAO.length; i++) {
    if (i > len) break;
    const [x, y] = SAO[i];
    if (i) p.line(...SAO[i - 1], x, y, C[4], a);
    if (i === 6) p.line(x, y, ...SAO[3], C[4], a);
    const r = Math.round(2 + 4 * clamp(1 - (t - i * 0.03) / 0.12));
    p.line(x - r, y, x + r, y, V[4], a);
    p.line(x, y - r, x, y + r, V[4], a);
    p.dot(x, y, WHITE, a);
    p.glow(x, y, 10, V[3], 0.6 * a);
  }
  const k = clamp((t - 0.2) / 0.1);
  if (k > 0) {
    const [x0, y0] = [-34, -30];
    const f = clamp((0.5 - t) / 0.2);
    p.beam(x0, y0, x0 + 68 * k, y0 + 60 * k, 4 * f, C[4], f);
    p.line(x0, y0, x0 + 68 * k, y0 + 60 * k, WHITE, f);
  }
}
