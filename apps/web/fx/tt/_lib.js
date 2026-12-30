// Đồ dùng chung cho hiệu ứng tự vẽ của game. Vẽ bằng bộ công cụ của pixelfx (MIT) nên cùng cỡ nét với
// các hiệu ứng còn lại. Mặt đất nhìn từ trên xuống: vòng tròn là tròn thật, khớp vùng đòn trong trận.
import { clamp, crystal, ease, fbm, fit, lerp, rand, TAU, WHITE } from "pixelfx";

/** Bảng màu theo hệ, từ tối tới sáng. */
export const HE = {
  kim: ["#2a1f08", "#6b4f16", "#b58a2c", "#e8c25a", "#fbe79a", "#fffbe0", "#ffffff"],
  thep: ["#0f1626", "#2c3d5c", "#54708f", "#8fb0c8", "#c4e0ee", "#ecfaff", "#ffffff"],
  moc: ["#0c1f0c", "#1f4a1c", "#3b7d2a", "#6db53c", "#aee05a", "#e6fbb0", "#ffffff"],
  doc: ["#160a24", "#34145a", "#5f2596", "#7ea32a", "#b4e03c", "#e6ff9a", "#ffffff"],
  thuy: ["#081a38", "#12407c", "#2476c0", "#48b0ea", "#92dcff", "#d8f6ff", "#ffffff"],
  hoa: ["#2a0808", "#6e1410", "#b8301a", "#f0641e", "#ffa838", "#ffe48a", "#ffffff"],
  tho: ["#1c120a", "#46301a", "#7a5630", "#ac7e48", "#dab274", "#f8e2b4", "#ffffff"],
  loi: ["#120a34", "#2e1c80", "#5a3ed0", "#8a7cff", "#bcc4ff", "#e8f0ff", "#ffffff"],
  quang: ["#3a2608", "#8a6418", "#d8a838", "#ffdc6a", "#fff0ac", "#fffbe4", "#ffffff"],
  am: ["#10061e", "#2c0f4e", "#54208a", "#8a3cd0", "#bc7af4", "#e8c8ff", "#ffffff"],
  "hon-don": ["#160620", "#4a1050", "#8c2488", "#d04cb4", "#f48cd4", "#ffd2f0", "#ffffff"],
  huyet: ["#1e0408", "#520a14", "#900f20", "#d02030", "#ff5650", "#ffb0a0", "#ffffff"],
  ngoc: ["#06201c", "#0e4a40", "#1c8470", "#38c4a0", "#80ecc8", "#d2fff0", "#ffffff"],
  xuong: ["#241c18", "#54483c", "#8c7c68", "#c0b096", "#e6dcc4", "#faf6e8", "#ffffff"],
  tham: ["#08081e", "#141c4c", "#243c8c", "#7c86ff", "#b0a8ff", "#e4deff", "#ffffff"],
};
export const mau = (he) => fit(HE[he], 7);

/** Vòng tròn nằm trên đất: nét sáng, quầng hai bên. */
export function vong(p, r, c, a = 1, glow = 0.3, cx = 0, cy = 0) {
  if (r < 1) return;
  const n = Math.ceil(r * TAU * 1.3);
  for (let i = 0; i < n; i++) {
    const g = (i / n) * TAU;
    p.blend(cx + Math.cos(g) * r, cy + Math.sin(g) * r, c, a);
  }
  if (glow > 0) p.glowRing(cx, cy, r, 7, c, glow * a);
}

/** Như p.shade nhưng độ mờ là trong suốt thật chứ không chấm caro. */
export function phu(p, x0, y0, x1, y1, fn) {
  const q = { c: 0, a: 1 };
  for (let y = Math.floor(y0); y <= y1; y++)
    for (let x = Math.floor(x0); x <= x1; x++) {
      q.c = 0;
      q.a = 1;
      fn(x + 0.5, y + 0.5, q);
      if (q.c && q.a > 0.02) p.blend(x + 0.5, y + 0.5, q.c, clamp(q.a));
    }
}

/** Hố cháy: đất sẫm lại, tâm còn đỏ. */
export function ho(p, C, R, a, seed) {
  phu(p, -R, -R, R, R, (x, y, q) => {
    const d = Math.hypot(x, y) / R;
    const n = fbm(x * 0.07 + seed * 7, y * 0.07, 2);
    const k = 1.15 - d + (n - 0.5) * 0.7;
    if (d > 0.98 || k < 0.3) return;
    q.c = k > 1.05 ? C[2] : k > 0.8 ? C[1] : C[0];
    q.a = a * clamp((k - 0.25) * 1.5) * 0.8;
  });
}

/** Vết nứt tỏa từ tâm; k là phần đã nứt, a là độ sáng còn lại. */
export function nut(p, C, R, n, seed, k, a) {
  for (let i = 0; i < n; i++) {
    let g = ((i + rand(seed, i) * 0.7) / n) * TAU;
    const len = R * (0.55 + 0.4 * rand(seed, i, 2)) * k;
    let [x, y] = [0, 0];
    for (let d = 0, s = 0; d < len; d += 7, s++) {
      g += (rand(seed, i, s, 3) - 0.5) * 0.9;
      const nx = x + Math.cos(g) * 7;
      const ny = y + Math.sin(g) * 7;
      for (let u = 0; u < 1; u += 0.14) {
        const [cx, cy] = [lerp(x, nx, u), lerp(y, ny, u)];
        p.blend(cx, cy + 1, C[0], a);
        p.blend(cx + 1, cy + 1, C[0], a * (d < len * 0.6 ? 1 : 0));
        p.blend(cx, cy, d < len * 0.4 ? C[5] : C[3], a);
      }
      p.glow(nx, ny, 7, C[3], 0.25 * a);
      [x, y] = [nx, ny];
    }
  }
}

/** Kiếm mũi chúi xuống, mũi ở (x, y). */
export function kiemCam(p, C, x, y, h, a = 1) {
  const guard = y - h * 0.72;
  p.beam(x, guard, x, y - 3, 3.4, C[3], a);
  p.line(x, guard, x, y, C[6], a);
  p.line(x + 1, guard, x + 1, y - 3, C[2], a);
  p.line(x - 4, guard, x + 4, guard, C[4], a);
  p.line(x - 3, guard + 1, x + 3, guard + 1, C[1], a);
  p.line(x, guard, x, y - h, C[1], a);
  p.line(x + 1, guard, x + 1, y - h, C[2], a);
  p.disc(x, y - h, 1.4, C[4], a);
  p.glow(x, y - h * 0.35, h * 0.4, C[4], 0.35 * a);
}

/** Vuốt, rễ, xương sườn: nét cong thuôn dần, gốc ở (x, y). */
export function vuot(p, C, x, y, h, bend, w, gai = false) {
  const n = Math.max(4, Math.round(h));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const cx = x + bend * u * u;
    const r = Math.max(0.6, w * (1 - u) ** 0.8);
    const cy = y - h * Math.sin((u * Math.PI) / 2.2);
    if (r < 1) p.px(cx, cy, C[4]);
    else {
      p.beam(cx - r, cy, cx + r, cy, 1.6, C[2]);
      p.px(cx + r, cy, C[0]);
      p.px(cx - r, cy, C[5]);
      p.line(cx - r + 1, cy, cx - r * 0.2, cy, C[3]);
    }
    if (u > 0.85) p.px(cx, cy, C[5]);
    if (gai && i % 6 === 3 && u < 0.85) {
      const s = i % 12 === 3 ? -1 : 1;
      p.line(cx + s * r, cy, cx + s * (r + 3), cy - 2, C[5]);
    }
  }
}

/** Lưỡi lửa đứng, gốc ở (x, y). */
export function luaDung(p, C, x, y, h, w, t, seed) {
  p.shade(x - w - 2, y - h - 2, x + w + 2, y + 2, (sx, sy, out) => {
    const u = (y - sy) / h;
    if (u < 0 || u > 1) return;
    const sway = Math.sin(t * 16 + u * 5 + seed) * 2.4 * u;
    const lick = 0.85 + 0.15 * Math.sin(u * 8 + t * 32 + seed * 3);
    // Bầu lửa phình ở một phần tư dưới rồi vuốt nhọn.
    const body = Math.min(1, 0.7 + u * 1.4) * (1 - u) ** 0.85;
    const q = Math.abs(sx - x - sway) / (w * body * lick + 0.01);
    if (q > 1) return;
    out.c = q < 0.35 && u < 0.7 ? C[6] : q < 0.6 ? C[5] : q < 0.82 ? C[4] : C[3];
  });
  p.glow(x, y - h * 0.4, h * 0.7, C[3], 0.4);
}

/** Một khối trồi lên từ đất theo kiểu của hệ; g chạy 0 tới 1 (có thể vượt nhẹ), melt là phần đã tan. */
export function khoi(p, kieu, C, x, y, h, lean, g, melt, t, seed) {
  const k = g * (1 - melt);
  if (k <= 0.02) return;
  switch (kieu) {
    case "kiem":
      kiemCam(p, C, x + (1 - Math.min(1, g)) * lean, y - (1 - Math.min(1, g)) * 70, h, 1 - melt);
      break;
    case "re":
      vuot(p, C, x, y, h * k, lean * 1.6 * k, 2.2 + h * 0.06, true);
      break;
    case "xuong":
    case "vuot":
      vuot(p, C, x, y, h * k, lean * 1.4 * k, 2 + h * 0.06);
      break;
    case "lua":
      luaDung(p, C, x, y, h * k * 1.15, 4 + h * 0.16, t, seed);
      break;
    case "sang":
      p.beam(x, y, x, y - h * 1.9, 5 * k, C[3], 0.55 * k);
      p.beam(x, y, x, y - h * 1.9, 2 * k, C[6], 0.9 * k);
      p.glowLine(x, y, x, y - h * 1.9, 9, C[3], 0.5 * k);
      break;
    default:
      crystal(p, x, y, h * k, (5 + h * 0.2) * (1 - melt * 0.3), lean * k, [C[0], ...C], {
        white: g < 0.4,
      });
  }
}

export const nay = (t, dur = 0.12) => ease.outBack(clamp(t / dur), 2.2);

/** Thái cực bán kính r, xoay góc g. */
export function thaiCuc(p, r, g, C, a = 1) {
  const [ca, sa] = [Math.cos(-g), Math.sin(-g)];
  p.shade(-r - 1, -r - 1, r + 1, r + 1, (x, y, out) => {
    const u = (x * ca - y * sa) / r;
    const v = (x * sa + y * ca) / r;
    const d = Math.hypot(u, v);
    if (d > 1) return;
    out.a = a;
    const top = Math.hypot(u, v + 0.5);
    const bot = Math.hypot(u, v - 0.5);
    let sang = u > 0;
    if (top < 0.5) sang = true;
    if (bot < 0.5) sang = false;
    if (top < 0.15) sang = false;
    if (bot < 0.15) sang = true;
    out.c = d > 1 - 1.3 / r ? C[4] : sang ? C[5] : C[0];
  });
}

const QUE = [7, 3, 5, 1, 0, 4, 2, 6];
/** Tám quẻ quanh vòng bán kính r. */
export function batQuai(p, r, g0, C, hot = -1) {
  QUE.forEach((bits, i) => {
    const g = g0 + (i / 8) * TAU;
    const [c, s] = [Math.cos(g), Math.sin(g)];
    const lit = i === hot;
    for (let l = 0; l < 3; l++) {
      const d = r + (l - 1) * 3;
      const lien = (bits >> l) & 1;
      for (let k = -5; k <= 5; k += 0.5)
        if (lien || Math.abs(k) > 1.2)
          p.px(c * d - s * k, s * d + c * k, lit ? WHITE : l === 1 ? C[5] : C[4]);
    }
    p.glow(c * r, s * r, 10, C[4], lit ? 0.7 : 0.25);
  });
}

const CHU = [
  ["#####", "..#..", "#####", "..#..", ".###.", "#.#.#", "..#.."],
  ["..#..", "#####", "#...#", "#####", "..#..", "#.#.#", "#...#"],
  ["#.#.#", "#####", "..#..", ".###.", "..#..", "##.##", "#...#"],
];
/** Chữ phù 5x7, không phải chữ thật. */
export function chu(p, n, x, y, c, s = 1) {
  p.sprite(CHU[n % CHU.length], { "#": c }, x - 2.5 * s, y - 3.5 * s, { scale: s });
}

/** Hạt bay lặp không mối nối: gọi fn(k, r) với k chạy 0 tới 1, r(n) là số ngẫu nhiên cố định của hạt. */
export function hat(n, t, dur, seed, fn) {
  for (let i = 0; i < n; i++) {
    const r = (m) => rand(seed, i, m);
    const speed = 1 + Math.floor(r(99) * 2);
    fn(((((t / dur) * speed + r(98)) % 1) + 1) % 1, r, i);
  }
}
export { clamp, lerp, TAU, WHITE };
