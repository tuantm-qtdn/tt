// Âm binh cầm thương lao tới, thân là khói hồn.
import { clamp, hat, mau, TAU, WHITE } from "./_lib.js";

const DAU = [
  "....#.....",
  "...###....",
  ".#######..",
  "#########.",
  "##ooooooo.",
  "#oooxooxo.",
  "#oooooooo.",
  ".ooooxoo..",
  "..oxoxo...",
];
export const meta = {
  name: "Quân hồn xung phong",
  size: [120, 56],
  origin: [62, 28],
  duration: 0.6,
  loop: true,
  options: { he: "ngoc" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.6;
  const y = Math.sin(u * TAU) * 1.5;
  hat(40, t, 0.6, 2, (k, r) => {
    const s = (1 - k) * 7;
    p.disc(
      4 - k * 58,
      y + (r(1) - 0.5) * 16 * (1 - k * 0.4) + Math.sin(k * 7 + r(2) * 6) * 3,
      s,
      k < 0.35 ? C[4] : C[3],
      0.42 * (1 - k),
    );
  });
  for (const dy of [-5, 5]) p.line(-46, y + dy, -4, y + dy * 0.6, C[5], (v) => v * 0.8);
  p.sprite(DAU, { "#": C[1], o: C[5], x: C[0] }, -6, y - 13, { scale: 2 });
  p.line(-20, y + 5, 40, y + 5, C[2]);
  p.line(-20, y + 4, 40, y + 4, C[4]);
  p.poly(
    [
      [38, y + 1],
      [48, y + 4.5],
      [38, y + 8],
    ],
    C[5],
  );
  p.line(38, y + 4, 48, y + 4, WHITE);
  p.glow(44, y + 4, 12, C[5], 0.8);
  p.glow(0, y, 26, C[3], 0.5);
  p.glow(-28, y, 20, C[3], 0.25 * clamp(1));
}
