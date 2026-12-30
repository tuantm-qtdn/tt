import { chu, clamp, hat, kiemCam, mau, TAU, vong, WHITE } from "./_lib.js";

export const meta = {
  name: "Linh đàn: sát trận",
  size: [128, 136],
  origin: [64, 76],
  duration: 3,
  loop: true,
  options: { he: "huyet", kiem: "kim" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const K = mau(o.kiem);
  const u = t / 3;
  const beat = 0.5 + 0.5 * Math.sin(u * TAU * 2);
  p.glow(0, 0, 60, C[3], 0.22 + 0.12 * beat);
  vong(p, 54, C[4], 1, 0.4);
  vong(p, 40, C[3], 0.8, 0.15);
  for (let i = 0; i < 8; i++) {
    const a = (u * TAU) / 8 + (i / 8) * TAU;
    chu(p, i, Math.cos(a) * 47, Math.sin(a) * 47, i % 2 ? C[4] : C[5]);
  }
  const pts = (s) =>
    Array.from({ length: 4 }, (_, i) => {
      const a = (-u * TAU) / 3 + (i / 3) * TAU + s;
      return [Math.cos(a) * 39, Math.sin(a) * 39];
    });
  p.polyline(pts(0), C[3], 0.8);
  p.polyline(pts(Math.PI), C[3], 0.8);
  // Sáu thanh kiếm cắm quanh trận, nhấp nhô.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU;
    const y = Math.sin(a) * 40;
    kiemCam(p, K, Math.cos(a) * 40, y - 2 + Math.sin(u * TAU + i) * 1.5, 30);
  }
  hat(22, t, 3, 5, (k, r) => {
    const a = r(1) * TAU;
    const d = r(2) * 50;
    p.dot(Math.cos(a) * d, Math.sin(a) * d - k * 26, r(3) < 0.3 ? WHITE : C[5], clamp((1 - k) * 2));
  });
}
