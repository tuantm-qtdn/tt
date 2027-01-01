// Hồ Lô Thu Yêu: hồ lô đứng giữa, khí độc và hồn yêu cuộn xoắn chui vào miệng hồ lô.
import { bao } from "./_phap-bao.js";
import { clamp, hat, mau, phu, TAU, vong } from "./_lib.js";

const R = 70;
const DUR = 1.2;
export const meta = {
  name: "Hồ lô thu yêu",
  size: [156, 156],
  origin: [78, 78],
  reach: R,
  duration: DUR,
  loop: true,
};

export function draw(p, t) {
  const C = mau("doc");
  const A = mau("am");
  const u = t / DUR;
  p.glow(0, 0, R, A[2], 0.5);
  // Bốn dải khí, hai tím hai lục, thuôn dần khi vào tâm.
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    if (d > 1 || d < 0.12) return;
    const g = Math.atan2(y, x) + Math.log(d + 0.12) * 2.1 + u * Math.PI;
    const s = Math.cos(g * 4);
    const luc = Math.cos(g * 2 + 0.78) > 0;
    const P = luc ? C : A;
    if (s < 0.05) {
      q.c = A[0];
      q.a = 0.4 * clamp((1 - d) * 4);
      return;
    }
    q.c = s > 0.93 ? P[5] : s > 0.7 ? P[4] : s > 0.4 ? P[3] : P[2];
    q.a = clamp((1 - d) * 5) * 0.85;
  });
  // Hồn yêu nhỏ bị kéo vào, đuôi chỉ ra ngoài.
  hat(12, t, DUR, 6, (k, r) => {
    const at = (kk) => {
      const g = r(1) * TAU - kk * 3.2;
      const d = (R - 6) * (1 - kk) + 8;
      return [Math.cos(g) * d, Math.sin(g) * d];
    };
    const a = clamp(k * 5) * clamp((1 - k) * 6);
    for (let i = 5; i >= 0; i--) {
      const [x, y] = at(Math.max(0, k - i * 0.025));
      p.disc(x, y, (3.6 - i * 0.5) * (1 - k * 0.5), i ? A[4] : A[5], a * (1 - i * 0.14));
    }
    const [x, y] = at(k);
    p.px(x - 1, y, A[0]);
    p.px(x + 1, y, A[0]);
  });
  vong(p, R - 1, C[4], 0.6, 0.3);
  p.glow(0, 0, 32, A[3], 0.8);
  const rung = Math.sin(u * TAU * 3);
  bao(p, "tu-kim-ho-lo", rung, -2 + Math.sin(u * TAU) * 1.5, 46, { goc: rung * 0.06 });
}
