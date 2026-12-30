// Trứng Niết Bàn: vỏ than hồng nứt sáng, lửa quấn quanh.
import { noise2 } from "pixelfx";
import { clamp, hat, luaDung, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Trứng Niết Bàn",
  size: [104, 128],
  origin: [52, 88],
  duration: 1.2,
  loop: true,
  options: { he: "hoa" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 1.2;
  const beat = 0.5 + 0.5 * Math.sin(u * TAU * 2);
  p.glow(0, -8, 50, C[3], 0.6 + 0.3 * beat);
  // Lửa sau lưng; tần số tròn chu kỳ nên lặp không giật.
  for (let i = 0; i < 9; i++)
    luaDung(
      p,
      C,
      -36 + i * 9,
      22,
      34 + 14 * Math.sin(u * TAU + i * 2.1),
      8,
      u * ((TAU * 2) / 16),
      i,
    );
  p.shade(-28, -46, 28, 30, (x, y, q) => {
    const v = (y + 6) / 34;
    const w = 25 * Math.sqrt(Math.max(0, 1 - v * v)) * (1 + v * 0.16);
    const e = Math.abs(x) / (w || 1);
    if (Math.abs(v) > 1 || e > 1) return;
    const n = Math.abs(noise2(x * 0.16 + 9, y * 0.16 + 4, 3) - 0.5);
    q.c =
      n < 0.035 + 0.03 * beat
        ? n < 0.02
          ? WHITE
          : C[5]
        : e > 0.9
          ? C[0]
          : x + y < -22
            ? C[3]
            : e > 0.6
              ? C[1]
              : C[2];
  });
  for (const x of [-22, -8, 8, 22])
    luaDung(p, C, x, 30, 18 + 6 * Math.sin(u * TAU + x), 7, u * ((TAU * 2) / 16), x);
  hat(24, t, 1.2, 4, (k, r) =>
    p.dot((r(1) - 0.5) * 80, 20 - k * 90, r(2) < 0.4 ? WHITE : C[4], clamp(2 - k * 2)),
  );
}
