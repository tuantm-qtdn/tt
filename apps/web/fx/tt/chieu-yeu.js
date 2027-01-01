// Chiếu Yêu Thần Quang: gương thần hướng mặt về yêu thú, rọi luồng sáng có vân nhãn xuyên thẳng.
import { bao } from "./_phap-bao.js";
import { clamp, hat, mau, nay, phu, WHITE } from "./_lib.js";

const L = 200;
export const meta = {
  name: "Chiếu yêu thần quang",
  size: [250, 92],
  origin: [34, 46],
  reach: L,
  duration: 0.7,
  loop: false,
};

export function draw(p, t) {
  if (t >= meta.duration) return;
  const C = mau("quang");
  const T = mau("thuy");
  const H = mau("hoa");
  const k = clamp((t - 0.06) / 0.1);
  const a = clamp((0.64 - t) / 0.3);
  if (k > 0)
    phu(p, 40, -24, 40 + (L - 40) * k, 24, (x, y, q) => {
      const u = x / L;
      const w = (9 + 11 * u) * (0.35 + 0.65 * a);
      const v = Math.abs(y) / w;
      if (v > 1) return;
      // Vòng nhãn chạy dọc luồng sáng.
      const nhan = Math.cos((x - Math.sqrt(1 - v * v) * 8) * 0.17 - t * 30);
      q.c = v < 0.14 ? WHITE : nhan > 0.5 ? T[3] : v < 0.4 ? C[5] : v < 0.75 ? C[3] : C[2];
      q.a = a * (v < 0.5 ? 0.95 : 0.75) * clamp((1 - u) * 8);
    });
  if (k > 0) {
    p.glowLine(44, 0, L * k, 0, 24, C[3], 0.5 * a);
    hat(22, t, 0.7, 8, (q, r) => {
      const x = 50 + r(1) * 142;
      const y = (r(2) - 0.5) * 46;
      if (x < L * k) p.dot(x + q * 12, y, r(3) < 0.25 ? H[5] : C[5], a * (1 - q));
    });
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * Math.PI * 2 + t * 2;
      p.line(
        34 + Math.cos(g) * 16,
        Math.sin(g) * 16,
        34 + Math.cos(g) * 23,
        Math.sin(g) * 23,
        C[4],
        a,
      );
    }
  }
  p.glow(32, 0, 26, C[3], 0.8 * a);
  const b = clamp((0.68 - t) / 0.16);
  bao(p, "chieu-yeu-kinh", 30, 0, Math.round(32 * nay(t, 0.1)), {
    goc: Math.PI / 2,
    a: b,
    trang: t < 0.04,
  });
}
