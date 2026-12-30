// Một mảnh của vòng đang nở hoặc khép, mặt hướng ra ngoài (sang phải): đầu sóng hoặc cụm băng.
import { crystal } from "pixelfx";
import { clamp, hat, mau, phu, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Mảnh vòng",
  size: [48, 56],
  origin: [24, 30],
  duration: 0.8,
  loop: true,
  options: { he: "thuy", kieu: "song" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.8;
  p.glow(0, 0, 22, C[3], 0.5);
  if (o.kieu === "bang") {
    const D = [C[0], ...C];
    crystal(p, -8, 8, 15, 7, -5, D, {});
    crystal(p, 9, 9, 17, 8, 6, D, {});
    crystal(p, 0, 11, 28, 10, 1, D, { glint: u });
    hat(8, t, 0.8, 3, (k, r) => p.dot((r(1) - 0.5) * 34, 8 - k * 24, WHITE, 1 - k));
    return;
  }
  phu(p, -20, -24, 18, 24, (x, y, q) => {
    const curl = 11 + 2.5 * Math.sin((y / 48) * TAU * 2 + u * TAU);
    const d = curl - x;
    if (d < 0 || d > 26) return;
    q.c = d < 2 ? WHITE : d < 4.5 ? C[5] : d < 9 ? C[4] : d < 16 ? C[3] : C[2];
    q.a = d < 9 ? 1 : clamp(1 - (d - 9) / 18);
  });
  hat(16, t, 0.8, 5, (k, r) =>
    p.dot(10 + k * 10, (r(1) - 0.5) * 44, r(2) < 0.5 ? WHITE : C[5], 1 - k),
  );
}
