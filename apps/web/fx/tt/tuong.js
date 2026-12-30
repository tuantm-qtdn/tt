// Một khúc thiết bích: tấm thép đinh tán, gai chĩa về hướng ép.
import { mau, WHITE } from "./_lib.js";

export const meta = {
  name: "Thiết bích",
  size: [48, 40],
  origin: [24, 20],
  duration: 0.8,
  loop: true,
  options: { he: "thep" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const H = mau("hoa");
  p.rect(-20, -13, 40, 26, C[1]);
  p.rect(-20, -13, 40, 2, C[4]);
  p.rect(-20, 11, 40, 2, C[0]);
  for (const x of [-20, 0]) {
    p.rect(x + 1, -9, 18, 18, C[2]);
    p.rect(x + 1, -9, 18, 1, C[3]);
    p.poly(
      [
        [x + 5, -4],
        [x + 10, -8],
        [x + 15, -4],
        [x + 15, 4],
        [x + 10, 8],
        [x + 5, 4],
      ],
      C[1],
    );
    p.disc(x + 10, 0, 3, H[3 + (Math.floor(t * 5) % 2)], 1);
    p.glow(x + 10, 0, 12, H[3], 0.6);
    for (const y of [-7, 7]) for (const dx of [3, 17]) p.px(x + dx, y, WHITE);
    for (const s of [-1, 1])
      p.poly(
        [
          [x + 6, s * 13],
          [x + 14, s * 13],
          [x + 10, s * 19],
        ],
        C[4],
      );
  }
}
