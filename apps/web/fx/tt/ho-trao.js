// Linh hồ vồ trúng: ba vệt vuốt cong quét qua, để lại đốm lửa hồ.
import { clamp, hat, mau, phu, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Linh hồ vồ",
  size: [84, 84],
  origin: [42, 42],
  reach: 30,
  duration: 0.45,
  loop: false,
};

export function draw(p, t) {
  if (t >= meta.duration) return;
  const C = mau("ngoc");
  const H = mau("huyet");
  const a = clamp((0.42 - t) / 0.22);
  const k = clamp(t / 0.12);
  p.glow(0, 0, 32, C[3], 0.7 * a);
  // u chạy dọc vuốt, v là khoảng cách tới sống vệt cong gần nhất.
  phu(p, -34, -34, 34, 34, (x, y, q) => {
    const u = (x + y) * 0.707;
    const n = (x - y) * 0.707 - 7 * Math.cos(u / 20);
    const i = Math.round(n / 11);
    if (Math.abs(i) > 1) return;
    const dai = 30 - Math.abs(i) * 6;
    const d = Math.abs(u) / dai;
    if (d > 1 || u > -dai + 2 * dai * k) return;
    const v = Math.abs(n - i * 11) / (4.2 * (1 - d * d));
    if (v > 1) return;
    q.c = v < 0.35 ? WHITE : v < 0.65 ? C[4] : i ? C[2] : H[3];
    q.a = a;
  });
  hat(12, t, 0.45, 2, (q, r) => {
    const g = r(1) * TAU;
    const [x, y] = [Math.cos(g) * (8 + q * 26), Math.sin(g) * (8 + q * 26)];
    p.beam(x, y, x, y - 5 * (1 - q), 3 * (1 - q), r(2) < 0.35 ? H[4] : C[4], a);
  });
}
