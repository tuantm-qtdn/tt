// Lô Hỏa Thuần Thanh: lò nghiêng miệng về phía yêu thú, phun lửa xanh thuần thành hình quạt.
import { fbm } from "pixelfx";
import { bao } from "./_phap-bao.js";
import { clamp, hat, mau, nay, phu, WHITE } from "./_lib.js";

const R = 120;
const MO = 0.62;
export const meta = {
  name: "Lô hỏa thuần thanh",
  size: [200, 210],
  origin: [56, 105],
  reach: R,
  duration: 0.8,
  loop: false,
};

export function draw(p, t) {
  if (t >= meta.duration) return;
  const C = mau("thuy");
  const V = mau("hoa");
  const ra = 1 - (1 - clamp((t - 0.06) / 0.22)) ** 2;
  const het = clamp((t - 0.42) / 0.34);
  // Lò đứng xa người một chút để không che tu sĩ.
  const X = 42;
  if (ra > 0)
    phu(p, X, -100, R + 4, 100, (x, y, q) => {
      const d = Math.hypot(x, y);
      // Sát miệng lò thì bó hẹp, ra xa mới xòe đủ hình quạt.
      const g = Math.max(Math.abs(Math.atan2(y, x)) / MO, Math.abs(y) / (8 + (x - X) * 1.7));
      const u = d / R;
      const n = fbm(x * 0.045 - t * 9, y * 0.06 + Math.sin(t * 9) * 0.3, 3);
      const dai = ra * (1.08 - 0.3 * g * g) + (n - 0.5) * 0.35;
      const k =
        Math.min(dai - u, (1.05 - g) * 0.7 + (n - 0.5) * 0.4) - het * (0.25 + u * 0.3 + n * 0.5);
      if (k < 0.02 || d > R) return;
      // Tâm gần miệng lò còn vàng, ra xa thuần xanh.
      const nong = k + (1 - u) * 0.25;
      q.c =
        nong > 0.62 ? WHITE : nong > 0.46 ? C[5] : nong > 0.3 ? C[4] : nong > 0.14 ? C[3] : C[2];
      if (u < 0.48 && nong > 0.36 && nong <= 0.62) q.c = V[5];
      q.a = clamp(k * 9) * (1 - het * 0.5) * 0.92;
    });
  p.glow(60, 0, 56 * ra, C[3], 0.5 * (1 - het));
  hat(26, t, 0.8, 4, (k, r) => {
    const g = (r(1) - 0.5) * 2 * MO;
    const d = 44 + k * 78;
    if (d < R * ra)
      p.disc(Math.cos(g) * d, Math.sin(g) * d, 1.6 * (1 - k), r(2) < 0.3 ? V[5] : C[5], 1 - k);
  });
  const a = clamp((0.76 - t) / 0.16);
  const giat = -4 * Math.sin(clamp((t - 0.06) / 0.2) * Math.PI);
  bao(p, "hong-lo", 32 + giat, 0, Math.round(32 * nay(t, 0.1)), {
    goc: Math.PI / 2,
    a,
    trang: t < 0.04,
  });
}
