import { batQuai, clamp, hat, mau, TAU, thaiCuc, vong, WHITE } from "./_lib.js";

export const meta = {
  name: "Linh đàn chờ",
  size: [96, 96],
  origin: [48, 48],
  duration: 4,
  loop: true,
  options: { he: "ngoc" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const g = (t / 4) * (TAU / 8);
  p.glow(0, 0, 44, C[3], 0.3);
  vong(p, 38, C[4], 1, 0.35);
  vong(p, 25, C[3], 0.8, 0.15);
  batQuai(p, 31, g, C, Math.floor(t * 2) % 8);
  thaiCuc(p, 12, -(t / 4) * TAU, C);
  hat(16, t, 4, 3, (k, r) => {
    const a = r(1) * TAU;
    const d = 12 + r(2) * 26;
    p.dot(Math.cos(a) * d, Math.sin(a) * d - k * 14, k < 0.4 ? WHITE : C[5], clamp((1 - k) * 2));
  });
}
