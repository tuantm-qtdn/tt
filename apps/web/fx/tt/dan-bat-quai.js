import { batQuai, clamp, hat, mau, TAU, thaiCuc, vong, WHITE } from "./_lib.js";

export const meta = {
  name: "Linh đàn: đứng trong trận",
  size: [176, 176],
  origin: [88, 88],
  reach: 80,
  duration: 4,
  loop: true,
  options: { he: "ngoc" },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 4;
  p.glow(0, 0, 84, C[3], 0.22);
  vong(p, 80, C[5], 1, 0.4);
  vong(p, 76, C[3], 0.7, 0);
  vong(p, 56, C[4], 0.9, 0.2);
  batQuai(p, 66, (u * TAU) / 8, C, Math.floor(t * 4) % 8);
  // Hình bát giác xoay ngược, đỉnh chạm vòng trong.
  for (const s of [0, 1]) {
    const pts = Array.from({ length: 5 }, (_, i) => {
      const a = (-u * TAU) / 4 + ((i + s / 2) / 4) * TAU;
      return [Math.cos(a) * 55, Math.sin(a) * 55];
    });
    p.polyline(pts, C[3], 0.7);
  }
  vong(p, 27, C[4], 1, 0.25);
  thaiCuc(p, 22, -u * TAU, C, 0.85);
  // Hai đốm linh khí đuổi nhau trên vòng ngoài, để lại đuôi.
  for (const s of [0, Math.PI])
    for (let i = 0; i < 16; i++) {
      const a = u * TAU * 2 + s - i * 0.045;
      p.dot(Math.cos(a) * 80, Math.sin(a) * 80, i < 4 ? WHITE : C[5], 1 - i / 16);
      if (i === 0) p.glow(Math.cos(a) * 80, Math.sin(a) * 80, 14, C[5], 0.7);
    }
  // Linh khí bốc lên từ vòng trận.
  hat(44, t, 4, 7, (k, r) => {
    const a = r(1) * TAU;
    const d = 18 + r(2) * 60;
    const [x, y] = [Math.cos(a) * d * (1 - k * 0.25), Math.sin(a) * d - k * 30];
    p.line(x, y, x, y + 3 + r(3) * 4, r(4) < 0.4 ? WHITE : C[5], clamp(k * 6) * (1 - k));
  });
}
