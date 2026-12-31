// Thái Sơ Tinh Vẫn nổ: mọi thứ co vào một điểm đen, rồi bung thành tinh vân xoắn ốc đầy sao.
import { rand } from "pixelfx";
import { clamp, mau, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 74;
const NO = 0.16;
export const meta = {
  name: "Tinh vẫn",
  size: [184, 184],
  origin: [92, 92],
  reach: R,
  duration: 1.1,
  loop: false,
  options: { he: "hon-don" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const C = mau(o.he);
  const S = mau("tham");
  const V = mau("quang");
  if (t < NO) {
    const k = t / NO;
    for (let i = 0; i < 26; i++) {
      const g = rand(4, i) * TAU;
      const d = R * (1 - k) * (0.5 + 0.5 * rand(4, i, 2));
      const [c, s] = [Math.cos(g + k), Math.sin(g + k)];
      p.line(c * d, s * d, c * (d + 14), s * (d + 14), i % 2 ? C[4] : V[4]);
    }
    vong(p, R * (1 - k) + 6, C[4], 0.9, 0.5);
    p.disc(0, 0, 9 + 3 * k, C[4], 1);
    p.disc(0, 0, 7 + 3 * k, S[0], 1);
    return;
  }
  const s = clamp((t - NO) / 0.2);
  const lan = 1 - (1 - s) ** 2.4;
  const a = clamp((1.04 - t) / 0.45);
  const quay = (t - NO) * 2.4;
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / (R * lan + 0.01);
    if (d > 1) return;
    const g = Math.atan2(y, x) - Math.log(d + 0.12) * 2.6 - quay;
    const v = Math.sin(g * 2);
    const hatBui = rand(Math.floor(x), Math.floor(y), 3);
    const loi = 1 - d;
    if (d < 0.2) q.c = d < 0.12 ? WHITE : V[4];
    else if (v > 0.55) q.c = loi > 0.45 ? V[3] : C[4];
    else if (v > 0.1) q.c = C[3];
    else if (v > -0.4) q.c = C[2];
    else q.c = S[1];
    if (hatBui > 0.965 && d > 0.2) q.c = WHITE;
    q.a = a * (v > 0.1 ? 0.95 : 0.7) * clamp((1 - d) * 5);
  });
  vong(p, R * lan, s < 1 ? WHITE : C[5], a, 0.7);
  p.glow(0, 0, 60, V[4], 0.9 * clamp(1 - (t - NO) * 3));
  for (let i = 0; i < 16; i++) {
    const g = rand(9, i) * TAU + quay * 0.4;
    const d = R * lan * (0.3 + 0.75 * rand(9, i, 2));
    const [x, y] = [Math.cos(g) * d, Math.sin(g) * d];
    const r = Math.round((1 + 3 * rand(9, i, 3)) * a * (0.6 + 0.4 * Math.sin(t * 20 + i)));
    p.line(x - r, y, x + r, y, V[5]);
    p.line(x, y - r, x, y + r, V[5]);
    p.glow(x, y, 8, i % 2 ? C[4] : V[3], 0.6 * a);
  }
}
