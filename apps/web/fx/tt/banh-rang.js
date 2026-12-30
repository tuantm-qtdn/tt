// Phi luân: bánh răng thép quay tít, răng nóng đỏ.
import { mau, TAU, WHITE } from "./_lib.js";

const R = 25;
export const meta = {
  name: "Phi luân",
  size: [72, 72],
  origin: [36, 36],
  duration: 0.4,
  loop: true,
  options: { he: "thep" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const H = mau("hoa");
  const g = (t / 0.4) * (TAU / 5);
  p.glow(0, 0, 34, H[3], 0.5);
  p.shade(-R - 6, -R - 6, R + 6, R + 6, (x, y, q) => {
    const d = Math.hypot(x, y);
    const a = Math.atan2(y, x) - g;
    const tooth = ((((a / TAU) * 10) % 1) + 1) % 1;
    const edge = R + 5 * (1 - tooth) ** 1.4;
    if (d > edge) return;
    const spoke = Math.cos(a * 5) > 0.35;
    if (d > 8 && d < 16 && !spoke) return;
    q.c =
      d > edge - 1.6
        ? tooth < 0.35
          ? WHITE
          : H[4]
        : d < 3.5
          ? H[4]
          : d > 21
            ? C[4]
            : d > 16
              ? C[2]
              : x + y < 0
                ? C[3]
                : C[1];
  });
  for (const s of [0, 1, 2]) {
    const a = g * 5 + (s / 3) * TAU;
    p.arc(0, 0, R + 7, 1.5, a, a + 1.2, H[5], (u) => u);
  }
}
