// Bách Độc Chướng: hai con rắn độc bằng khói đuổi nhau quanh người, bốn viên đan nhả chướng khí.
import { fbm } from "pixelfx";
import { hat, mau, phu, TAU, WHITE } from "./_lib.js";

const R = 92;
export const meta = {
  name: "Độc xà chướng",
  size: [204, 204],
  origin: [102, 102],
  reach: R,
  duration: 2,
  loop: true,
  options: { he: "doc" },
};

function ran(p, C, g0, u) {
  const N = 64;
  for (let i = N; i >= 0; i--) {
    const k = i / N;
    const g = g0 - k * 2.5;
    const d = R * 0.74 + Math.sin(k * 13 - u * TAU * 2) * 7;
    const [x, y] = [Math.cos(g) * d, Math.sin(g) * d];
    const r = i < 3 ? 6 : 6.2 * (1 - k) ** 0.6 + 0.8;
    p.disc(x, y, r + 1.3, C[0], 1);
    p.disc(x, y, r, i % 6 < 2 ? C[4] : C[3], 1);
    p.disc(x - Math.cos(g) * r * 0.35, y - Math.sin(g) * r * 0.35, r * 0.45, C[5], 0.7);
  }
  // Đầu rắn nhìn theo chiều bò, lưỡi thè theo nhịp.
  const d = R * 0.74 + Math.sin(-u * TAU * 2) * 7;
  const [cx, cy] = [Math.cos(g0) * d, Math.sin(g0) * d];
  const [tx, ty] = [-Math.sin(g0), Math.cos(g0)];
  const at = (a, b) => [cx + tx * a - ty * b, cy + ty * a + tx * b];
  p.poly([at(-5, -8), at(4, -8), at(15, -3), at(15, 3), at(4, 8), at(-5, 8)], C[0]);
  p.poly([at(-4, -6.5), at(4, -6.5), at(13, -2), at(13, 2), at(4, 6.5), at(-4, 6.5)], C[4]);
  p.line(...at(-2, 0), ...at(11, 0), C[3]);
  const H = mau("huyet");
  for (const s of [-1, 1]) {
    p.disc(...at(6, s * 4), 1.4, H[4], 1);
    p.glow(...at(6, s * 4), 6, H[3], 0.6);
  }
  if (Math.sin(u * TAU * 4) > -0.2) {
    p.line(...at(15, 0), ...at(20, 0), H[3]);
    p.line(...at(20, 0), ...at(23, -2), H[3]);
    p.line(...at(20, 0), ...at(23, 2), H[3]);
  }
}

export function draw(p, t, o) {
  const C = mau(o.he);
  const T = mau("am");
  const u = t / meta.duration;
  const [lx, ly] = [Math.cos(u * TAU) * 0.8, Math.sin(u * TAU) * 0.8];
  // Khói loãng ở giữa cho thấy tu sĩ, đặc dần ra mép, mép khói lởm chởm.
  phu(p, -R - 6, -R - 6, R + 6, R + 6, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    const n = fbm(x * 0.045 + lx, y * 0.045 + ly, 3);
    if (d > 0.88 + n * 0.22 || d < 0.2) return;
    const k = n + d * 0.3;
    q.c = k > 0.88 ? C[3] : k > 0.7 ? T[2] : T[1];
    q.a = Math.min(0.72, (d - 0.2) * 1.2);
  });
  ran(p, C, u * TAU, u);
  ran(p, C, u * TAU + Math.PI, u);
  for (let i = 0; i < 4; i++) {
    const g = -u * TAU * 0.5 + (i / 4) * TAU;
    const [x, y] = [Math.cos(g) * R * 0.42, Math.sin(g) * R * 0.42];
    for (let s = 1; s < 5; s++)
      p.disc(
        Math.cos(g + s * 0.13) * R * 0.42,
        Math.sin(g + s * 0.13) * R * 0.42,
        4 - s * 0.7,
        C[3],
        0.5,
      );
    p.disc(x, y, 4.6, C[0], 1);
    p.disc(x, y, 3.6, i % 2 ? T[4] : C[4], 1);
    p.px(x - 1, y - 2, WHITE);
    p.glow(x, y, 13, C[3], 0.5);
  }
  hat(20, t, meta.duration, 8, (k, r) => {
    const a = r(1) * TAU;
    const d = R * (0.35 + r(2) * 0.6);
    p.ring(Math.cos(a) * d, Math.sin(a) * d - k * 14, 1 + r(3) * 2.4, 1, C[5], (1 - k) * 0.9);
  });
}
