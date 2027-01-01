// Linh hồ chạy quanh người, nhìn từ trên: đầu nhọn hai tai lớn, thân trắng ngọc, đuôi bông quất theo nhịp.
import { hat, mau, TAU, WHITE } from "./_lib.js";

const DUR = 0.5;
export const meta = {
  name: "Linh hồ chạy",
  size: [104, 60],
  origin: [60, 30],
  duration: DUR,
  loop: true,
};

export function draw(p, t) {
  const C = mau("ngoc");
  const H = mau("huyet");
  const u = (t / DUR) * TAU;
  p.glow(4, 0, 36, C[3], 0.6);
  // Đuôi bông: phình giữa, chóp đỏ.
  const duoi = (vien) => {
    for (let i = 36; i >= 0; i--) {
      const q = i / 36;
      const r = 1.6 + 6.4 * Math.sin(Math.PI * (q * 0.88 + 0.06)) ** 1.3;
      const y = Math.sin(u - q * 3.4) * 9 * q;
      p.disc(-9 - i, y, r + (vien ? 1.4 : 0), vien ? C[1] : q > 0.72 ? H[4] : C[5], 1);
      if (!vien && q < 0.7) p.px(-9 - i, y - r * 0.4, WHITE);
      if (!vien && q < 0.7) p.px(-9 - i, y + r * 0.7, C[4]);
    }
  };
  duoi(true);
  duoi(false);
  // Bốn chân đổi cặp theo nhịp chạy.
  const buoc = Math.sin(u) * 6;
  const chan = [
    [10, -1, buoc],
    [10, 1, -buoc],
    [-5, -1, -buoc],
    [-5, 1, buoc],
  ];
  for (const [x, s, d] of chan) {
    p.beam(x, s * 4, x + 4 + d, s * 10, 5, C[1], 1);
    p.beam(x, s * 4, x + 4 + d, s * 10, 2.8, C[5], 1);
    p.disc(x + 4 + d, s * 10, 1.8, H[3], 1);
  }
  const than = (k, c) => {
    for (let x = -11; x <= 15; x++) {
      const w = (6.4 - ((x - 2) / 8) ** 2) * k;
      if (w > 0) p.beam(x, -w, x, w, 1.8, c, 1);
    }
  };
  than(1.15, C[1]);
  than(0.9, C[5]);
  p.line(-9, 0, 12, 0, WHITE);
  // Tai trước, đầu đè lên.
  for (const s of [-1, 1]) {
    p.poly(
      [
        [6, s * 15],
        [22, s * 8],
        [13, s * 2],
      ],
      C[1],
    );
    p.poly(
      [
        [9, s * 12.5],
        [19, s * 7.5],
        [14, s * 4],
      ],
      H[4],
    );
  }
  p.poly(
    [
      [12, 0],
      [16, -8.5],
      [24, -7],
      [36, 0],
      [24, 7],
      [16, 8.5],
    ],
    C[1],
  );
  p.poly(
    [
      [14, 0],
      [17, -6.5],
      [23, -5.5],
      [33, 0],
      [23, 5.5],
      [17, 6.5],
    ],
    WHITE,
  );
  for (const s of [-1, 1]) p.line(21, s * 4, 25, s * 2, C[0]);
  p.disc(18, 0, 1.2, H[3], 1);
  p.disc(34, 0, 1.4, C[0], 1);
  hat(10, t, DUR, 5, (k, r) =>
    p.dot(-6 - k * 42, (r(1) - 0.5) * 34, r(2) < 0.3 ? H[5] : C[5], 1 - k),
  );
}
