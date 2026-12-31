// Kim liên: đài sen vàng ba tầng cánh như hỏa liên (sen-lua.js), nhưng trải trên đất quanh tu sĩ, xoay chậm
// và lặp không mối nối. Nhụy là đài vàng sẫm chứ không lóa trắng, để tu sĩ áo sáng đứng trên vẫn nổi rõ.
import { clamp, hat, mau, phu, TAU, vong, WHITE } from "./_lib.js";

const DUR = 4;
const R = 66;
/** Mỗi vòng lặp một tầng xoay đúng một cánh nên khung cuối nối liền khung đầu. */
const TANG = [
  { n: 10, r: R, w: 0.3, dir: 1 },
  { n: 8, r: 47, w: 0.38, dir: -1 },
  { n: 6, r: 30, w: 0.5, dir: 1 },
];
export const meta = {
  name: "Kim liên",
  size: [176, 176],
  origin: [88, 88],
  reach: R,
  duration: DUR,
  loop: true,
  options: { he: "quang", seed: 1 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const k = t / DUR;
  const tho = 0.5 + 0.5 * Math.sin(k * TAU);
  p.glow(0, 0, R + 14, C[3], 0.35 + 0.12 * tho);
  TANG.forEach((l, li) => {
    const s = TAU / l.n;
    const xoay = l.dir * k * s + li * 0.3;
    phu(p, -l.r - 1, -l.r - 1, l.r + 1, l.r + 1, (x, y, q) => {
      const d = Math.hypot(x, y) / l.r;
      if (d > 1 || d < 0.12) return;
      const f = ((((Math.atan2(y, x) - xoay) % s) + s) % s) - s / 2;
      // Cánh phình ở giữa, nhọn ở đầu.
      const e = Math.abs(f) / (l.w * Math.sin(Math.PI * d ** 0.8) ** 0.8 + 0.001);
      if (e > 1) return;
      // Ánh kim lan chậm từ nhụy ra đầu cánh, mỗi vòng lặp một lượt.
      const anh = clamp(1 - Math.abs(((d * l.r) / R - k * 1.6 + 0.3) / 0.16));
      const vien = e > 0.82 || d > 0.93;
      const gan = e < 0.12;
      q.a = 0.92;
      q.c = vien
        ? C[anh > 0.5 ? 5 : 4]
        : gan
          ? C[anh > 0.3 ? 5 : 4]
          : d > 0.6
            ? C[anh > 0.6 ? 4 : 3]
            : C[anh > 0.6 ? 3 : 2];
    });
  });
  // Đài sen: gương sẫm, viền sáng, hạt vàng.
  p.disc(0, 0, 11, C[1], 1);
  vong(p, 11, C[4], 1, 0.15);
  for (let i = 0; i < 6; i++) {
    const g = ((i + k) / 6) * TAU;
    p.disc(Math.cos(g) * 7, Math.sin(g) * 7, 1.2, C[3], 1);
  }
  vong(p, R + 2, C[4], 0.35 + 0.2 * tho, 0.2);
  // Bụi vàng bay lên từ cánh.
  hat(26, t, DUR, o.seed, (u, r) => {
    const g = r(1) * TAU;
    const d = 22 + r(2) * 44;
    const [x, y] = [Math.cos(g) * d, Math.sin(g) * d - u * 18];
    p.dot(x, y, r(3) < 0.4 ? WHITE : C[5], clamp(u * 5) * (1 - u));
  });
}
