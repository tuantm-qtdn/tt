// Lốc cát: phễu cát xoáy đứng trên mặt đất, chân ở gốc tọa độ, bụi cuốn quanh chân.
import { clamp, hat, mau, TAU, vong } from "./_lib.js";

const CAO = 74;
export const meta = {
  name: "Lốc cát",
  size: [112, 116],
  origin: [56, 92],
  duration: 0.8,
  loop: true,
  options: { he: "tho" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.8;
  const quay = u * TAU;
  p.glow(0, 0, 38, C[2], 0.5);
  for (let i = 0; i < 3; i++) vong(p, 14 + i * 7, C[3], 0.55 - i * 0.12, 0.12);
  // Bụi cuốn quanh chân.
  hat(34, t, 0.8, 5, (k, r) => {
    const a = r(1) * TAU + k * 4;
    const d = 30 - k * 18;
    p.disc(
      Math.cos(a) * d,
      Math.sin(a) * d * 0.6,
      3.4 * (1 - k) + 1,
      r(2) < 0.5 ? C[3] : C[2],
      0.6,
    );
  });
  // Thân phễu: từng lát ê-líp chồng lên nhau, sọc xoáy chạy theo góc quay.
  for (let y = 0; y <= CAO; y++) {
    const k = y / CAO;
    const w = 6 + 32 * k ** 1.4;
    const lac = Math.sin(quay + k * 5) * 5 * k;
    for (let x = -Math.floor(w); x <= w; x++) {
      const e = x / w;
      const g = Math.asin(clamp(e, -1, 1));
      const soc = Math.sin(g * 2 - quay * 2 + k * 15);
      const c =
        soc > 0.72 ? C[6] : soc > 0.35 ? C[5] : soc > -0.2 ? C[4] : soc > -0.7 ? C[3] : C[2];
      const a = (Math.abs(e) > 0.86 ? 0.55 : 0.9) * clamp((1 - k) * 5);
      p.blend(x + lac + 0.5, -y + 0.5, c, a);
    }
  }
  hat(20, t, 0.8, 9, (k, r) => {
    const h = r(1);
    const a = r(2) * TAU + k * 5;
    p.disc(Math.cos(a) * (12 + 34 * h), -h * CAO + Math.sin(a) * 6, 1.3, C[5], 1 - k);
  });
}
