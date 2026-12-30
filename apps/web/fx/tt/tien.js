// Đạn hệ thủy: ba kim băng, hoặc mũi tên kết từ nước.
import { hat, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Thủy tiễn, băng châm",
  size: [64, 32],
  origin: [36, 16],
  duration: 0.5,
  loop: true,
  options: { he: "thuy", kieu: "kim" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.5;
  if (o.kieu === "kim") {
    for (const [x, y] of [
      [0, 0],
      [-9, -6],
      [-9, 6],
    ]) {
      p.line(x - 14, y, x - 4, y, C[4], (v) => v * 0.8);
      p.poly(
        [
          [x - 5, y - 2.6],
          [x + 15, y],
          [x - 5, y + 2.6],
        ],
        C[3],
      );
      p.line(x - 4, y, x + 16, y, WHITE);
      p.px(x - 5, y, C[2]);
      p.glow(x + 12, y, 8, C[4], 0.6);
    }
    hat(8, t, 0.5, 2, (k, r) => p.dot(-4 - k * 24, (r(1) - 0.5) * 18, WHITE, 1 - k));
    return;
  }
  p.shade(-34, -10, 22, 10, (x, y, q) => {
    const v = (x + 32) / 52;
    if (v < 0 || v > 1) return;
    const w = (v > 0.72 ? (1 - v) / 0.28 : v * 1.1) * 6.5;
    const e = Math.abs(y - Math.sin(u * TAU + x * 0.25) * 1.6 * (1 - v)) / (w + 0.01);
    if (e > 1) return;
    q.c = e > 0.78 ? C[5] : y < -1 && v > 0.5 ? WHITE : e > 0.45 ? C[3] : C[4];
    q.a = 0.35 + v;
  });
  p.glow(8, 0, 18, C[3], 0.6);
  hat(12, t, 0.5, 4, (k, r) =>
    p.disc(-6 - k * 26, (r(1) - 0.5) * 13, 1.3 * (1 - k) + 0.4, r(2) < 0.4 ? WHITE : C[4], 1),
  );
}
