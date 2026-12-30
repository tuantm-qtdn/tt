// Vạn độc vực: đầm độc tròn sôi sùng sục, khói độc kết thành sọ bay lên.
import { fbm } from "pixelfx";
import { clamp, hat, mau, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 62;
const SO = [
  "..#####..",
  ".#ooooo#.",
  "#ooooooo#",
  "#oxxoxxo#",
  "#oxxoxxo#",
  ".#ooxoo#.",
  "..#oooo#.",
  "..#x#x#..",
];
export const meta = {
  name: "Vạn độc vực",
  size: [144, 156],
  origin: [72, 86],
  reach: 62,
  duration: 2.4,
  loop: true,
  options: { he: "doc" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 2.4;
  const [lx, ly] = [Math.cos(u * TAU) * 0.9, Math.sin(u * TAU) * 0.9];
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    if (d > 0.97 + 0.03 * Math.sin(Math.atan2(y, x) * 9 + u * TAU * 2)) return;
    const n = fbm(x * 0.05 + lx, y * 0.05 + ly, 3);
    q.c = d > 0.92 ? C[4] : n > 0.62 ? C[3] : n > 0.5 ? C[2] : C[1];
    q.a = 0.8;
  });
  vong(p, R - 1, C[4], 0.9, 0.5);
  hat(26, t, 2.4, 5, (k, r) => {
    const a = r(1) * TAU;
    const d = r(2) * R * 0.85;
    const [x, y] = [Math.cos(a) * d, Math.sin(a) * d];
    if (k < 0.8) {
      p.disc(x, y, 1 + k * 4, C[3], 0.9);
      p.px(x - 1 - k, y - 1 - k, WHITE);
    } else p.ring(x, y, 5 + (k - 0.8) * 14, 1, C[5], (1 - k) * 5);
  });
  for (let i = 0; i < 3; i++) {
    const k = (u + i / 3) % 1;
    const x = [-26, 24, 0][i] + Math.sin(k * 7) * 4;
    const y = [10, 0, -8][i] - k * 52;
    for (let s = 0; s < 5; s++)
      p.disc(x + Math.sin(k * 9 + s) * 3, y + 6 + s * 5, 6 - s * 0.8, C[2], 0.4 * (1 - k));
    p.sprite(SO, { "#": C[1], o: C[4], x: C[0] }, x - 4, y - 4, { a: clamp(k * 5) * (1 - k) });
    p.glow(x, y, 16, C[3], 0.4 * (1 - k));
  }
}
