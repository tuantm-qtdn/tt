// Khốn Sát Trận: trận nhìn từ trên xuống, vòng ngoài khớp vùng đòn. Cứ nửa giây (đúng nhịp sát thương)
// trận siết một lần: gai đá trồi lên, sóng xung kích lan ra vòng ngoài.
import { chu, clamp, khoi, mau, nay, phu, TAU, vong, WHITE } from "./_lib.js";

const R = 66;
const NHIP = 0.5;
export const meta = {
  name: "Khốn sát trận",
  size: [176, 176],
  origin: [88, 88],
  reach: R,
  duration: NHIP * 4,
  loop: true,
  options: { he: "tho", seed: 1 },
};

export function draw(p, t, o) {
  const C = mau(o.he);
  const S = mau("kim");
  const u = t / meta.duration;
  const nhip = Math.floor(t / NHIP + 1e-6);
  const b = t / NHIP - nhip;
  const loe = clamp(1 - b * 2.2);
  // Nền trận sẫm lại để nổi trên mọi màu đất, sáng bừng lúc siết.
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    if (d > 1) return;
    q.c = loe > 0.4 ? C[2] : C[1];
    q.a = 0.26 + 0.22 * d + 0.15 * loe;
  });
  vong(p, R - 1, S[4], 1, 0.25 + 0.4 * loe);
  vong(p, 56, S[3], 0.8, 0);
  // Vạch khắc chạy giữa hai vòng.
  for (let i = 0; i < 24; i++) {
    const g = ((i + u * 6) / 24) * TAU;
    const [c, s] = [Math.cos(g), Math.sin(g)];
    p.line(c * 58, s * 58, c * 63, s * 63, i % 3 ? S[2] : S[5], 0.9);
  }
  // Hai tam giác xoay ngược nhau, chữ trận ở đỉnh.
  for (const dir of [1, -1]) {
    const g0 = ((dir * u) / 3) * TAU - TAU / 4;
    const at = (i) => [Math.cos(g0 + (i / 3) * TAU) * 55, Math.sin(g0 + (i / 3) * TAU) * 55];
    p.polyline([at(0), at(1), at(2), at(3)], loe > 0.3 ? S[5] : S[3], 0.85);
    for (let i = 0; i < 3; i++) {
      const [x, y] = at(i);
      p.disc(x, y, 6, C[0], 0.9);
      chu(p, i, x, y, loe > 0.3 ? WHITE : S[4]);
    }
  }
  // Linh khí từ vòng ngoài siết vào tâm, dồn tới đúng lúc trận đánh.
  for (let i = 0; i < 12; i++) {
    const g = ((i + 0.5) / 12) * TAU + b * 0.5;
    const d = 54 * (1 - b) + 6;
    for (let k = 0; k < 9; k++) {
      const [e, h] = [d + k * 1.5, g - k * 0.02];
      p.blend(Math.cos(h) * e, Math.sin(h) * e, k < 3 ? S[5] : S[3], b * (1 - k / 9));
    }
  }
  // Sóng xung kích lan ra từ tâm.
  if (b < 0.6) vong(p, 8 + 56 * clamp(b / 0.5), WHITE, 1 - b / 0.6, 0.5);
  // Gai đá trồi lên, mỗi nhịp lệch nhau nửa bước.
  const gai = [];
  for (let i = 0; i < 9; i++) {
    const g = ((i + (nhip % 2) / 2) / 9) * TAU;
    const d = i % 3 === 0 ? 20 : 40;
    gai.push([Math.cos(g) * d, Math.sin(g) * d + 5, i]);
  }
  gai.sort((m, n) => m[1] - n[1]);
  const g = nay(b + 0.12, 0.2);
  const tan = clamp((b - 0.45) / 0.4);
  for (const [x, y, i] of gai) khoi(p, "da", C, x, y, 17, x * 0.08, g, tan, t, o.seed + i);
}
