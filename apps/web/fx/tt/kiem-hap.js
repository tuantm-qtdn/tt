// Phi kiếm trong hạp đang bay: lưỡi bản rộng, cánh chuôi vàng, tua đỏ, kéo ba vệt kiếm khí.
import { hat, mau, TAU, WHITE } from "./_lib.js";

const DUR = 0.4;
export const meta = {
  name: "Phi kiếm xuất hạp",
  size: [92, 36],
  origin: [56, 18],
  duration: DUR,
  loop: true,
};

export function draw(p, t) {
  const C = mau("thep");
  const V = mau("kim");
  const H = mau("huyet");
  const u = (t / DUR) * TAU;
  for (const [y, n, w] of [
    [0, 46, 2.4],
    [-5, 30, 1.4],
    [5, 30, 1.4],
  ])
    for (let i = 0; i < n; i++) {
      const q = 1 - i / n;
      const yy = y + Math.sin(u + i * 0.22) * 1.2 * (1 - q);
      for (let j = -w * q; j <= w * q; j++) p.blend(-8 - i, yy + j, q > 0.6 ? C[4] : C[3], q * 0.7);
    }
  p.glow(12, 0, 22, C[3], 0.55);
  p.poly(
    [
      [-2, -5],
      [20, -4.5],
      [33, 0],
      [20, 4.5],
      [-2, 5],
    ],
    C[0],
  );
  p.poly(
    [
      [-1, -3.8],
      [20, -3.4],
      [30, 0],
      [-1, 0],
    ],
    C[5],
  );
  p.poly(
    [
      [-1, 0],
      [30, 0],
      [20, 3.4],
      [-1, 3.8],
    ],
    C[3],
  );
  p.line(0, 0, 30, 0, WHITE);
  p.poly(
    [
      [-5, -8],
      [1, -5],
      [0, 0],
      [1, 5],
      [-5, 8],
      [-3, 0],
    ],
    V[1],
  );
  p.poly(
    [
      [-4, -6],
      [0, -4],
      [-1, 0],
      [0, 4],
      [-4, 6],
      [-2, 0],
    ],
    V[4],
  );
  p.beam(-10, 0, -4, 0, 2.6, V[2], 1);
  p.disc(-11, 0, 1.8, V[4], 1);
  for (let i = 0; i < 10; i++) {
    const y = Math.sin(u * 2 - i * 0.6) * i * 0.35 + 2;
    p.blend(-12 - i, y, H[4], 1);
    p.blend(-12 - i, y + 1, H[2], 1);
  }
  const s = Math.floor(((t / DUR) % 1) * 28);
  p.line(s, -3, s + 4, 2, WHITE);
  hat(6, t, DUR, 3, (k, r) => p.dot(10 - k * 44, (r(1) - 0.5) * 18, C[5], 1 - k));
}
