// Thái Sơ Tinh Vẫn đang bay: hành tinh nứt lửa hỗn độn, vành đai nghiêng, đuôi bụi sao.
import { fbm } from "pixelfx";
import { hat, mau, TAU, WHITE } from "./_lib.js";

const B = 13;
export const meta = {
  name: "Tinh cầu",
  size: [104, 64],
  origin: [70, 32],
  duration: 0.8,
  loop: true,
  options: { he: "hon-don" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const V = mau("quang");
  const S = mau("tham");
  const u = t / 0.8;
  for (let i = 9; i > 0; i--) {
    const y = Math.sin(i * 0.9 + u * TAU) * i * 0.5;
    p.disc(-i * 6, y, (10 - i) * 1.2, i % 2 ? C[1] : S[2], 0.75 - i * 0.06);
    p.disc(-i * 6 + 2, y, (10 - i) * 0.7, C[3], 0.7 - i * 0.06);
  }
  p.glow(0, 0, 30, C[3], 0.6);
  // Vành đai: nửa sau vẽ trước, nửa trước vẽ sau quả cầu.
  const vanh = (truoc) => {
    for (let i = 0; i < 160; i++) {
      const g = (i / 160) * TAU;
      if (Math.sin(g) > 0 !== truoc) continue;
      for (const [r, c] of [
        [24, V[4]],
        [22, V[3]],
        [20, C[4]],
      ]) {
        const [x, y] = [Math.cos(g) * r, Math.sin(g) * r * 0.28];
        const sang = Math.abs(((i / 160 - u + 2) % 1) - 0.5) < 0.05;
        p.px(x * 0.92 - y * 0.4, x * 0.4 + y * 0.92, sang ? WHITE : c);
      }
    }
  };
  vanh(false);
  p.shade(-B - 1, -B - 1, B + 1, B + 1, (x, y, q) => {
    const d = Math.hypot(x, y) / B;
    if (d > 1) return;
    const z = Math.sqrt(1 - d * d);
    const [lx, lz] = [Math.cos(u * TAU), Math.sin(u * TAU)];
    const n = fbm(x * 0.13 + lx * 0.7 + 5, y * 0.13 + lz * 0.7, 3);
    const sang = (x * 0.6 - y * 0.6) / B + z * 0.5;
    const nut = Math.abs(n - 0.5) < 0.035;
    q.c =
      d > 0.92
        ? S[0]
        : nut
          ? V[4]
          : sang > 0.7
            ? S[4]
            : sang > 0.25
              ? S[3]
              : sang > -0.2
                ? S[2]
                : S[1];
  });
  vanh(true);
  hat(12, t, 0.8, 9, (k, r) =>
    p.dot(-6 - k * 58, (r(1) - 0.5) * 30 * (1 - k * 0.4), r(2) < 0.4 ? V[4] : C[5], 1 - k),
  );
}
