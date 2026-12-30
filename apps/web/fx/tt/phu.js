// Lá bùa đang bay: giấy, chữ phù phát sáng. `so` lá xòe hình quạt.
import { chu, hat, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Phù chú",
  size: [56, 56],
  origin: [28, 28],
  duration: 0.8,
  loop: true,
  options: { giay: ["#8a6a20", "#e8c860", "#fff0a8"], he: "huyet", so: 1 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.8;
  p.glow(0, 0, 22, C[3], 0.6 + 0.2 * Math.sin(u * TAU));
  for (let i = 0; i < o.so; i++) {
    const g = (i - (o.so - 1) / 2) * 0.62 + Math.sin(u * TAU) * 0.18;
    const [c, s] = [Math.cos(g), Math.sin(g)];
    const lift = o.so > 1 ? 9 : 0;
    const [ox, oy] = [s * lift, -c * lift + (o.so > 1 ? 5 : 0)];
    p.shade(-26, -26, 26, 26, (x, y, q) => {
      const a = (x - ox) * c + (y - oy) * s;
      const b = -(x - ox) * s + (y - oy) * c;
      const bend = Math.sin(u * TAU + b * 0.3) * 0.8;
      if (Math.abs(a + bend) > 5.5 || Math.abs(b) > 10) return;
      const m = Math.abs(a + bend) > 4.4 || Math.abs(b) > 9;
      const ink =
        (Math.abs(b + 6) < 0.7 && Math.abs(a) < 3) ||
        (Math.abs(b - 6.5) < 0.7 && Math.abs(a) < 2) ||
        Math.abs(a) < 0.7 ||
        (Math.abs(b) < 0.7 && Math.abs(a) < 3.2) ||
        (Math.abs(b - 3) < 0.6 && Math.abs(a) < 2.4);
      q.c = m ? hexOf(o.giay[0]) : ink ? (u < 0.5 ? C[3] : C[4]) : hexOf(o.giay[a < 0 ? 2 : 1]);
    });
  }
  hat(10, t, 0.8, 5, (k, r) => {
    const a = r(1) * TAU;
    p.dot(
      Math.cos(a) * (10 + k * 14),
      Math.sin(a) * (10 + k * 14),
      r(2) < 0.3 ? WHITE : C[4],
      1 - k,
    );
  });
  if (o.so > 1) chu(p, 0, 0, 14, C[5]);
}
const hexOf = (h) => {
  const n = parseInt(h.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
