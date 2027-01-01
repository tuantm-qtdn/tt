// Vạn Kiếm Xuất Hạp: hạp kiếm hiện trên đầu, nắp bật, kiếm quang phụt ra.
import { bao } from "./_phap-bao.js";
import { clamp, hat, mau, nay, TAU } from "./_lib.js";

export const meta = {
  name: "Mở hạp kiếm",
  size: [116, 120],
  origin: [58, 84],
  reach: 34,
  duration: 0.6,
  loop: false,
};

export function draw(p, t) {
  if (t >= meta.duration) return;
  const C = mau("thep");
  const V = mau("quang");
  const a = clamp((0.58 - t) / 0.18);
  const y = -42 - 3 * Math.sin(clamp(t / 0.5) * Math.PI);
  p.glow(4, y - 4, 32, C[3], 0.6 * a);
  // Kiếm quang phụt theo hướng miệng hạp.
  const k = clamp((t - 0.08) / 0.16);
  if (k > 0)
    for (const [g, d] of [
      [-0.98, 34],
      [-0.78, 44],
      [-0.58, 34],
    ]) {
      const [c, s] = [Math.cos(g), Math.sin(g)];
      const f = a * clamp((0.44 - t) / 0.2);
      p.beam(8 + c * 12, y - 6 + s * 12, 8 + c * d * k, y - 6 + s * d * k, 3, C[4], f);
      p.line(8 + c * 12, y - 6 + s * 12, 8 + c * (d + 5) * k, y - 6 + s * (d + 5) * k, C[6], f);
    }
  bao(p, "phi-kiem-hap", 0, y, Math.round(38 * nay(t, 0.12)), { a, trang: t < 0.05 });
  hat(12, t, 0.6, 5, (q, r) => {
    const g = -0.78 + (r(1) - 0.5) * 1.4;
    const d = 14 + q * 34;
    p.dot(6 + Math.cos(g) * d, y - 4 + Math.sin(g) * d, r(2) < 0.5 ? V[4] : C[5], a * (1 - q));
  });
  // Vòng linh khí dưới chân báo đã xuất chiêu.
  const v = clamp(t / 0.3);
  for (let i = 0; i < 40; i++) {
    const g = (i / 40) * TAU;
    p.blend(Math.cos(g) * 26 * v, Math.sin(g) * 12 * v, C[4], a * (1 - v) * 1.4);
  }
}
