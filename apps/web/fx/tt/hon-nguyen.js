// Hỗn nguyên: châu đen giữa đĩa xoáy tử khí nuốt sáng quanh nó. Bản lớn có khe trời đất tách đôi.
import { clamp, hat, mau, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 60;
const DUR = 1.2;
export const meta = {
  name: "Hỗn nguyên",
  size: [140, 140],
  origin: [70, 70],
  reach: R,
  duration: DUR,
  loop: true,
  options: { he: "hon-don", lon: false, seed: 1 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const T = mau("tham");
  const G = mau("quang");
  const u = t / DUR;
  const tay = o.lon ? 4 : 3;
  p.glow(0, 0, R + 8, C[2], 0.5);
  // Đĩa xoáy: các tay cuộn vào tâm, quay đúng một tay mỗi vòng lặp để nối liền.
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    if (d > 1 || d < 0.16) return;
    const s = Math.sin((Math.atan2(y, x) + Math.log(d + 0.08) * 2.6) * tay - u * TAU);
    const P = o.lon && s < 0 ? T : C;
    const k = Math.abs(s);
    q.c = k > 0.93 ? P[5] : k > 0.72 ? P[4] : k > 0.4 ? P[3] : k > 0.18 ? P[2] : P[0];
    q.a = clamp((1 - d) * 5) * (k > 0.4 ? 0.85 : 0.6);
  });
  // Đá vụn và linh khí bị hút vào.
  hat(o.lon ? 54 : 34, t, DUR, o.seed + 3, (k, r) => {
    const g = r(1) * TAU + k * 3.4;
    const d = R * (1 - k) * (0.75 + 0.25 * r(2)) + 6;
    const c = r(3) < 0.2 ? WHITE : r(3) < 0.45 ? G[4] : C[4];
    p.disc(Math.cos(g) * d, Math.sin(g) * d, 0.7 + r(4) * 1.3 * (1 - k), c, clamp(k * 5));
  });
  if (o.lon) {
    // Trong sáng bay lên thành trời, đục nặng chìm xuống thành đất.
    const w = 0.8 + 0.2 * Math.sin(u * TAU);
    for (let x = -R + 6; x <= R - 6; x++) {
      const e = Math.sqrt(1 - (x / (R - 5)) ** 2);
      const y = Math.sin(x * 0.16 + u * TAU) * 2.4;
      p.blend(x, y - 2 * e * w, G[5], e);
      p.blend(x, y - 1, WHITE, e);
      p.blend(x, y, WHITE, e);
      p.blend(x, y + 2 * e * w, T[4], e);
    }
    p.glow(0, 0, 34, G[3], 0.45);
  }
  vong(p, R - 1, C[4], 0.75, 0.35);
  const r = (o.lon ? 13 : 10) + Math.sin(u * TAU);
  p.glow(0, 0, r * 2.4, C[4], 0.7);
  p.disc(0, 0, r + 1.6, C[5], 1);
  p.disc(0, 0, r, C[0], 1);
  p.disc(-r * 0.3, -r * 0.35, r * 0.42, C[2], 1);
  p.disc(-r * 0.36, -r * 0.42, r * 0.16, WHITE, 1);
}
