// Kim liên: đài sen vàng nằm trên đất quanh tu sĩ, xoay chậm và lặp không mối nối. Cánh chỉ có viền sáng,
// lòng cánh gần trong và giữa đài để trống, để luôn thấy rõ tu sĩ và yêu thú đứng trên đó.
import { mau, phu, TAU, vong } from "./_lib.js";

const DUR = 4;
/** Mỗi vòng lặp một lớp xoay đúng một cánh nên khung cuối nối liền khung đầu. */
const LOP = [
  { n: 12, r0: 26, r1: 65, w: 0.25, dir: 1, a: 1 },
  { n: 8, r0: 15, r1: 40, w: 0.36, dir: -1, a: 0.8 },
];
/** Bề ngang cánh từ gốc (0) tới đầu (1): phình ở giữa, đầu vuốt nhọn. */
const rong = (d) =>
  d < 0.4 ? Math.sin((d / 0.4) * (Math.PI / 2)) ** 0.7 : 1 - ((d - 0.4) / 0.6) ** 2;
export const meta = {
  name: "Kim liên",
  size: [160, 160],
  origin: [80, 80],
  reach: 66,
  duration: DUR,
  loop: true,
  options: { he: "quang", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  let t = 0;
  return {
    update(dt) {
      t += dt;
    },
    draw(p) {
      const k = (t / DUR) % 1;
      const tho = 0.5 + 0.5 * Math.sin(k * TAU);
      vong(p, 65, C[4], 0.45 + 0.15 * tho, 0);
      for (const l of LOP) {
        const s = TAU / l.n;
        phu(p, -l.r1 - 1, -l.r1 - 1, l.r1 + 1, l.r1 + 1, (x, y, q) => {
          const r = Math.hypot(x, y);
          const d = (r - l.r0) / (l.r1 - l.r0);
          if (d < 0 || d > 1) return;
          const g = Math.atan2(y, x) - l.dir * k * s;
          const f = Math.abs((((g % s) + s) % s) - s / 2);
          // Khoảng cách tới mép cánh tính bằng pixel, để viền dày đều.
          const mep = (l.w * rong(d) - f) * r;
          if (mep < 0) return;
          const vien = mep < 1.5 || (f * r < 0.6 && d > 0.25 && d < 0.8);
          q.c = vien ? C[3] : d > 0.7 ? C[3] : C[2];
          q.a = l.a * (vien ? 0.85 + 0.15 * tho : 0.24 + 0.36 * d);
        });
      }
    },
  };
}
