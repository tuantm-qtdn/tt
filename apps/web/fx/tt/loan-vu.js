// Thanh Loan mổ: ba lông vũ ngọc xòe quạt bổ xuống, gió xoáy cuốn quanh.
import { clamp, mau, TAU, vong, WHITE } from "./_lib.js";

const R = 34;
export const meta = {
  name: "Loan vũ",
  size: [92, 104],
  origin: [46, 56],
  reach: R,
  duration: 0.5,
  loop: false,
  options: { he: "ngoc" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const C = mau(o.he);
  const L = mau("thuy");
  const s = clamp(t / 0.14);
  const a = clamp((0.46 - t) / 0.2);
  vong(p, R * (1 - (1 - s) ** 2), C[4], a * 0.8, 0.4);
  // Gió: ba nét cong đuổi nhau.
  for (let i = 0; i < 3; i++) {
    const g = t * 14 + (i / 3) * TAU;
    p.arc(0, 0, R * (0.72 + 0.2 * s), 2, g, g + 1.3 * s, C[5], a);
  }
  for (let i = -1; i <= 1; i++) {
    // Ba lông cùng gốc phía trên, xòe ra như vuốt.
    const g = Math.PI / 2 + i * 0.55 * s;
    const [c, n] = [Math.cos(g), Math.sin(g)];
    const at = (d, b) => [c * d - n * b, n * d + c * b - 34 - 14 * (1 - s)];
    const dai = i ? 54 : 64;
    for (let d = 0; d <= dai; d += 0.5) {
      const u = d / dai;
      const w = 5.5 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.03)) ** 1.2;
      const khe = Math.floor(d) % 6 === 0;
      p.line(...at(d, -w), ...at(d, 0), khe ? C[1] : C[4], a);
      p.line(...at(d, 0), ...at(d, w), khe ? C[1] : C[2], a);
    }
    p.disc(...at(dai * 0.72, 0), 4, L[1], a);
    p.disc(...at(dai * 0.72, 0), 2.6, L[4], a);
    p.disc(...at(dai * 0.72, 0), 1, WHITE, a);
    p.line(...at(0, 0), ...at(dai * 0.6, 0), C[5], a);
  }
  p.glow(0, 0, 34, C[3], 0.5 * a);
}
