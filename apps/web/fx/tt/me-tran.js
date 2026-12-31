// Bát Quái Mê Trận: tám cột đá khắc quẻ quây thành vòng, đất ở giữa cuộn xoáy vào mắt trận.
import { batQuai, hat, mau, phu, TAU, thaiCuc, vong, WHITE } from "./_lib.js";

const R = 74;
export const meta = {
  name: "Mê trận",
  size: [180, 196],
  origin: [90, 104],
  reach: R,
  duration: 1.6,
  loop: true,
  options: { he: "tho" },
};

function cot(p, C, V, x, y, sang) {
  const h = 25;
  p.ellipse(x, y + 1, 8, 3, C[0], 0.7);
  p.rect(x - 6, y - h, 12, h, C[0]);
  p.rect(x - 5, y - h + 1, 10, h - 2, C[2]);
  p.rect(x - 5, y - h + 1, 3, h - 2, C[3]);
  p.rect(x - 7, y - h - 2, 14, 4, C[0]);
  p.rect(x - 6, y - h - 1, 12, 2, C[4]);
  const c = sang ? WHITE : V[3];
  for (const k of [6, 10, 14]) {
    p.line(x - 3, y - h + k, x - 1, y - h + k, c);
    p.line(x + 1, y - h + k, x + 3, y - h + k, c);
  }
  p.glow(x, y - h + 10, sang ? 18 : 10, V[3], sang ? 0.8 : 0.35);
}

export function draw(p, t, o) {
  const C = mau(o.he);
  const V = mau("quang");
  const u = t / meta.duration;
  // Ba dải cát xoáy vào tâm; xoay đúng một phần ba vòng mỗi lượt nên lặp không giật.
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    if (d > 1 || d < 0.16) return;
    const g = Math.atan2(y, x) + Math.log(d) * 3.4 - u * TAU * (1 / 3) * 2;
    const v = Math.sin(g * 3);
    const nhap = Math.sin(g * 9 + d * 5);
    q.c = v > 0.72 ? V[3] : v > 0.2 ? C[3] : v > -0.4 ? C[2] : C[1];
    if (nhap > 0.85 && v > 0) q.c = C[4];
    q.a = 0.86;
  });
  vong(p, R - 1, V[3], 1, 0.4);
  batQuai(p, R * 0.52, (-u * TAU) / 8, V);
  p.glow(0, 0, 26, V[3], 0.6);
  thaiCuc(p, 13, -u * TAU, V);
  hat(18, t, meta.duration, 3, (k, r) => {
    const d = R * (1 - k) + 8;
    const a = r(1) * TAU + k * 5;
    p.dot(Math.cos(a) * d, Math.sin(a) * d, r(2) < 0.4 ? V[5] : C[5], k * 1.4);
  });
  const hot = Math.floor(u * 8);
  const cots = Array.from({ length: 8 }, (_, i) => [((i + 0.5) / 8) * TAU, i]);
  cots.sort((a, b) => Math.sin(a[0]) - Math.sin(b[0]));
  for (const [g, i] of cots)
    cot(p, C, V, Math.cos(g) * R * 0.88, Math.sin(g) * R * 0.88 + 8, i === hot);
}
