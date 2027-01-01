// Phất Triệu Linh Kỳ: cờ hiện trên đầu, nghiêng qua nghiêng lại, hồ hỏa bay ra hai bên.
import { bao } from "./_phap-bao.js";
import { clamp, mau, nay, TAU, vong } from "./_lib.js";

export const meta = {
  name: "Phất kỳ triệu linh",
  size: [110, 120],
  origin: [55, 84],
  reach: 34,
  duration: 0.65,
  loop: false,
};

export function draw(p, t) {
  if (t >= meta.duration) return;
  const C = mau("ngoc");
  const H = mau("huyet");
  const a = clamp((0.62 - t) / 0.18);
  const goc = Math.sin(clamp(t / 0.55) * TAU) * 0.4;
  p.glow(0, -44, 34, H[3], 0.55 * a);
  bao(p, "ngu-hanh-ky", goc * 12, -46, Math.round(44 * nay(t, 0.12)), { goc, a, trang: t < 0.04 });
  const k = clamp(t / 0.45);
  vong(p, 32 * k, C[4], a * (1 - k * 0.5), 0.4);
  for (let i = 0; i < 8; i++) {
    const g = (i / 8) * TAU + k * 2.4;
    const d = 30 * k;
    const [x, y] = [Math.cos(g) * d, Math.sin(g) * d * 0.7 - 20 * (1 - k)];
    p.disc(x, y, 3, C[3], a);
    p.beam(x, y, x, y - 7, 2.4, C[4], a);
    p.px(x, y, C[6]);
  }
}
