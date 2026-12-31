// Phệ Huyết Trảm: huyết đao cán xương quét ngang, vệt chém răng cưa, máu văng rồi bị hút ngược về.
import { rand } from "pixelfx";
import { clamp, mau, phu, WHITE } from "./_lib.js";

const R = 104;
const SWEEP = 0.2;
const SPAN = 2.1;
export const meta = {
  name: "Phệ huyết trảm",
  size: [240, 240],
  origin: [120, 120],
  reach: R,
  duration: 0.85,
  loop: false,
  options: { he: "huyet" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const C = mau(o.he);
  const X = mau("xuong");
  const k = clamp(t / SWEEP);
  const h = -SPAN / 2 + SPAN * k;
  const fade = clamp((0.62 - t) / 0.3);
  // Vệt chém: mép ngoài răng cưa như hàm thú, trong thân có tia máu.
  phu(p, 0, -R - 2, R + 4, R + 2, (x, y, q) => {
    const d = Math.hypot(x, y);
    const g = Math.atan2(y, x);
    const lag = h - g;
    if (lag < 0 || g < -SPAN / 2) return;
    const u = (g + SPAN / 2) / SPAN;
    const rang = Math.abs(((u * 13) % 1) - 0.5) * 2;
    const mep = R - rang * 11;
    const day = 48 * Math.sin(Math.PI * clamp(u * 0.94 + 0.03)) ** 0.8;
    const v = (mep - d) / day;
    if (v < 0 || v > 1) return;
    const soi = Math.sin(d * 0.55 + g * 5) > 0.45;
    q.c = v < 0.07 ? WHITE : v < 0.2 ? C[5] : v < 0.45 ? C[4] : soi ? C[2] : v < 0.7 ? C[3] : C[1];
    q.a = fade * (1.1 - v * 0.55);
  });
  // Huyết đao đi đầu vệt chém.
  if (t < SWEEP + 0.14) {
    const a = clamp((SWEEP + 0.14 - t) / 0.12);
    const [c, s] = [Math.cos(h), Math.sin(h)];
    const at = (d, b) => [c * d - s * b, s * d + c * b];
    p.beam(...at(16, 0), ...at(66, 0), 5, X[0], a);
    p.beam(...at(16, 0), ...at(66, 0), 3, X[3], a);
    for (let d = 22; d < 64; d += 9) p.line(...at(d, -2), ...at(d, 2), X[1], a);
    p.poly([at(56, 5), at(76, 7), at(104, -6), at(96, -34), at(88, -12), at(70, -6)], C[0], a);
    p.poly([at(60, 3), at(76, 5), at(100, -6), at(95, -28), at(85, -9), at(70, -4)], C[3], a);
    p.line(...at(76, 5), ...at(101, -6), WHITE, a);
    p.line(...at(101, -6), ...at(96, -30), WHITE, a);
    p.disc(...at(68, 0), 3.4, C[5], a);
    p.glow(...at(86, -4), 26, C[3], 0.7 * a);
  }
  // Giọt máu bắn ra rồi chảy ngược về tu sĩ.
  for (let i = 0; i < 34; i++) {
    const r = (n) => rand(7, i, n);
    const g = -SPAN / 2 + SPAN * r(1);
    const sinh = ((g + SPAN / 2) / SPAN) * SWEEP;
    const s = t - sinh;
    if (s < 0) continue;
    const xa = R * (0.6 + 0.45 * r(2));
    const ra = clamp(s / 0.14);
    const ve = clamp((s - 0.24) / 0.36) ** 2;
    if (ve >= 1) continue;
    const d = (R * 0.45 + (xa - R * 0.45) * ra) * (1 - ve);
    const gg = g + ve * 0.9;
    const [x, y] = [Math.cos(gg) * d, Math.sin(gg) * d];
    const dai = ve > 0 ? 9 : 3;
    p.line(x, y, x + Math.cos(gg) * dai, y + Math.sin(gg) * dai, C[2]);
    p.disc(x, y, 1 + r(3) * 1.8, C[r(4) < 0.4 ? 4 : 3], 1);
    p.px(x - 1, y - 1, C[5]);
  }
  const hut = clamp((t - 0.4) / 0.3);
  if (hut > 0) p.glow(0, 0, 22 * Math.sin(hut * Math.PI), C[3], 0.8);
}
