// Lá bay của chiêu xoay quanh người: lá phong xanh, lá bồ đề vàng.
import { hat, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Lá bay",
  size: [44, 44],
  origin: [22, 22],
  duration: 0.8,
  loop: true,
  options: { he: "moc", kieu: "phong" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const g = (t / 0.8) * TAU;
  const [c, s] = [Math.cos(g), Math.sin(g)];
  const R = o.kieu === "phong" ? 10 : 13;
  p.glow(0, 0, 20, C[3], o.kieu === "phong" ? 0.35 : 0.8);
  p.shade(-18, -18, 18, 18, (x, y, q) => {
    const a = x * c + y * s;
    const b = -x * s + y * c;
    const d = Math.hypot(a, b);
    const f = Math.atan2(a, -b);
    // Lá phong có năm thùy; lá bồ đề hình tim, đuôi nhọn dài.
    const r =
      o.kieu === "phong"
        ? R * (0.62 + 0.38 * Math.abs(Math.cos(f * 2.5)))
        : R *
          (0.55 +
            0.3 * Math.abs(Math.sin(f)) +
            (Math.abs(f) < 0.3 ? 0.6 * (1 - Math.abs(f) / 0.3) : 0) -
            (Math.abs(f) > 2.8 ? 0.25 : 0));
    if (d > r) {
      if (Math.abs(a) < 0.8 && b > 0 && b < R + 4) q.c = C[1];
      return;
    }
    q.c =
      d > r - 1.4
        ? C[1]
        : Math.abs(a) < 0.8
          ? C[5]
          : Math.abs(Math.abs(a) - (b + R * 0.5) * 0.6) < 0.7
            ? C[4]
            : a < 0
              ? C[3]
              : C[2];
  });
  if (o.kieu !== "phong")
    hat(8, t, 0.8, 2, (k, r) =>
      p.dot(Math.cos(r(1) * TAU) * (6 + k * 12), Math.sin(r(1) * TAU) * (6 + k * 12), WHITE, 1 - k),
    );
}
