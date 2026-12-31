// Truy Hồn Phù đang bay: oan hồn há miệng lao tới, trán dán huyết phù, đuôi hồn kéo dài.
import { hat, mau, phu, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Phù truy hồn",
  size: [92, 52],
  origin: [62, 26],
  duration: 0.6,
  loop: true,
  options: { he: "ngoc" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const H = mau("huyet");
  const V = mau("quang");
  const u = t / 0.6;
  // Đuôi hồn chẻ ba, lượn sóng về phía sau.
  phu(p, -58, -18, 14, 18, (x, y, q) => {
    const d = Math.hypot((x - 2) / 11, y / 8.5);
    const k = clamp01(-x / 58);
    const song = Math.sin(x * 0.16 + u * TAU) * 4 * k;
    const che = 7.5 * (1 - k) * (0.75 + 0.25 * Math.cos(y * 0.9 + 1));
    const than = x < 2 ? Math.abs(y - song) / (che + 0.5) : 9;
    const m = Math.min(d, than);
    if (m > 1) return;
    q.c = m > 0.8 ? C[4] : m > 0.45 ? C[3] : C[2];
    q.a = (1 - k * 0.85) * 0.95;
  });
  p.glow(2, 0, 26, C[3], 0.55);
  // Mặt oan hồn: hốc mắt đỏ, miệng ngoác theo nhịp.
  const ngoac = 3 + 1.6 * Math.sin(u * TAU);
  for (const s of [-1, 1]) {
    p.ellipse(8, s * 3.8, 2.4, 1.8, C[0]);
    p.px(9, s * 3.8, H[4]);
    p.glow(9, s * 3.8, 6, H[3], 0.7);
  }
  p.ellipse(12, 0, 1.8, ngoac * 0.7, C[0]);
  // Huyết phù dán ngang trán, mép phất phơ.
  const x0 = -10;
  const phat = Math.sin(u * TAU + 1) * 1.5;
  p.poly(
    [
      [x0, -7],
      [x0 + 8, -7],
      [x0 + 8 + phat, 7],
      [x0 + phat, 7],
    ],
    H[1],
  );
  p.poly(
    [
      [x0 + 1, -6],
      [x0 + 7, -6],
      [x0 + 7 + phat, 6],
      [x0 + 1 + phat, 6],
    ],
    V[3],
  );
  p.line(x0 + 4, -5, x0 + 4 + phat, 5, H[2]);
  for (const y of [-4, 0, 3]) p.line(x0 + 2, y, x0 + 6, y, H[2]);
  hat(9, t, 0.6, 6, (k, r) =>
    p.dot(-8 - k * 46, (r(1) - 0.5) * 24, r(2) < 0.3 ? WHITE : C[5], 1 - k),
  );
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
