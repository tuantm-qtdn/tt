// Nhật thực: vành lửa mặt trời cháy khắp phía ngoài, sát tâm là bóng râm an toàn.
import { fbm } from "pixelfx";
import { clamp, mau, phu, TAU, vong, WHITE } from "./_lib.js";

// Tỉ lệ trong/ngoài đúng bằng vùng đòn: 85 / 345.
const R = 160;
const IN = 40;
export const meta = {
  name: "Nhật thực",
  size: [336, 336],
  origin: [168, 168],
  reach: 160,
  duration: 1.2,
  loop: false,
  options: { he: "hoa" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const C = mau(o.he);
  const out = IN + (R - IN) * (1 - (1 - clamp(t / 0.3)) ** 2);
  const burn = clamp((1.1 - t) / 0.7);
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y);
    if (d < IN || d > out) return;
    const a = Math.atan2(y, x);
    const n = fbm(Math.cos(a) * 4 + d * 0.05 - t * 5, Math.sin(a) * 4 + d * 0.02, 5);
    const k =
      0.16 + n * 1.5 - (1 - burn) * 1.2 - ((d - IN) / (R - IN)) * 0.2 + (out - d < 10 ? 0.35 : 0);
    if (k < 0.1) return;
    q.c = k > 0.78 ? WHITE : k > 0.62 ? C[5] : k > 0.46 ? C[4] : k > 0.32 ? C[3] : C[2];
    q.a = clamp(burn * 1.3) * (k < 0.32 ? 0.7 : 0.95);
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t;
    p.line(
      Math.cos(a) * IN,
      Math.sin(a) * IN,
      Math.cos(a) * (IN + (out - IN) * 0.5),
      Math.sin(a) * (IN + (out - IN) * 0.5),
      C[5],
      (u) => (1 - u) * burn,
    );
  }
  vong(p, IN, WHITE, burn, 0.9);
  vong(p, IN + 1.5, C[5], burn, 0);
  vong(p, out, C[5], burn, 0.6);
}
