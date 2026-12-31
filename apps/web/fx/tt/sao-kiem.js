// Kiếm sao Bắc Đẩu đang bay: thân kiếm bằng tinh quang, bảy ngôi sao nối nhau kéo thành đuôi.
import { hat, mau, TAU, WHITE } from "./_lib.js";

export const meta = {
  name: "Kiếm sao",
  size: [112, 48],
  origin: [68, 24],
  duration: 0.6,
  loop: true,
  options: { he: "tham" },
};

/** Đuôi hình gáo Bắc Đẩu, tính từ chuôi kiếm lùi về sau. */
const SAO = [
  [-8, 0],
  [-17, 3],
  [-26, 2],
  [-35, -2],
  [-38, -11],
  [-51, -13],
  [-53, -3],
];

function sao(p, x, y, C, k) {
  const r = Math.round(1 + k * 2);
  p.line(x - r, y, x + r, y, C[5]);
  p.line(x, y - r, x, y + r, C[5]);
  p.px(x, y, WHITE);
  p.glow(x, y, 7 + k * 4, C[3], 0.6);
}

export function draw(p, t, o) {
  const C = mau(o.he);
  const V = mau("quang");
  const u = t / 0.6;
  for (let i = 1; i < SAO.length; i++) p.line(...SAO[i - 1], ...SAO[i], C[3], 0.9 - i * 0.09);
  p.line(...SAO[3], ...SAO[6], C[3], 0.3);
  SAO.forEach(([x, y], i) => sao(p, x, y, i % 2 ? C : V, 0.5 + 0.5 * Math.sin((u - i / 7) * TAU)));
  // Lưỡi kiếm: sống trắng, hai mép xanh thẫm, mũi có tia sao.
  p.poly(
    [
      [-2, -3.5],
      [24, -3],
      [34, 0],
      [24, 3],
      [-2, 3.5],
    ],
    C[1],
  );
  p.poly(
    [
      [-1, -2.4],
      [24, -2],
      [31, 0],
      [24, 2],
      [-1, 2.4],
    ],
    C[3],
  );
  p.line(0, 0, 33, 0, WHITE);
  p.line(0, -1, 24, -1, C[5]);
  const chay = Math.floor(u * 30);
  p.line(chay, -2, chay + 3, 1, WHITE);
  p.poly(
    [
      [-3, -7],
      [1, -3],
      [1, 3],
      [-3, 7],
      [-1, 0],
    ],
    V[3],
  );
  p.line(-7, 0, -3, 0, V[1]);
  p.glow(14, 0, 18, C[3], 0.5);
  sao(p, 34, 0, V, 0.6 + 0.4 * Math.sin(u * TAU * 2));
  hat(8, t, 0.6, 4, (k, r) => p.dot(20 - k * 60, (r(1) - 0.5) * 22, C[5], 1 - k));
}
