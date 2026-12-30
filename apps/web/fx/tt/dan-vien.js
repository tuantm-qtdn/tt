// Vật ném của chiêu ném vòng cung: độc đan, bào tử, giọt axit, hồ lô, sọ độc, cầu khói, mặt trời nhỏ, đạn pháo.
import { clamp, hat, mau, TAU, WHITE } from "./_lib.js";

const SO = [
  "..#####..",
  ".#ooooo#.",
  "#ooooooo#",
  "#oxxoxxo#",
  "#oxxoxxo#",
  ".#ooxoo#.",
  "..#oooo#.",
  "..#x#x#..",
];
const HOLO = [
  "....#....",
  "...#o#...",
  "....#....",
  "...#o#...",
  "..#ooo#..",
  "..#owo#..",
  "...#o#...",
  "..#ooo#..",
  ".#owooo#.",
  ".#wooom#.",
  ".#ooomm#.",
  "..#####..",
];
export const meta = {
  name: "Vật ném",
  size: [48, 48],
  origin: [24, 24],
  duration: 0.8,
  loop: true,
  options: { he: "moc", kieu: "dan" },
};

function cau(p, C, r) {
  p.shade(-r - 1, -r - 1, r + 1, r + 1, (x, y, q) => {
    const d = Math.hypot(x, y) / r;
    if (d > 1) return;
    const l = -(x + y) / (r * 1.4);
    q.c = d > 0.88 ? C[0] : l > 0.55 ? WHITE : l > 0.2 ? C[4] : l > -0.25 ? C[3] : C[2];
  });
}

export function draw(p, t, o) {
  const C = mau(o.he);
  const u = t / 0.8;
  p.glow(0, 0, 20, C[3], 0.6);
  const rung = (n, c, up) =>
    hat(n, t, 0.8, 3, (k, r) => {
      const a = r(1) * TAU;
      p.disc(
        Math.cos(a) * (4 + k * 14),
        Math.sin(a) * (4 + k * 14) - k * up,
        2.4 * (1 - k) + 0.4,
        c,
        clamp(1.2 - k),
      );
    });
  switch (o.kieu) {
    case "dan":
      cau(p, C, 6.5);
      for (let i = 0; i < 14; i++) {
        const a = u * TAU + i * 0.2;
        p.dot(Math.cos(a) * 12, Math.sin(a) * 5, i > 9 ? WHITE : C[4], i / 14);
      }
      rung(8, C[3], 4);
      break;
    case "bao-tu":
      cau(p, C, 7);
      for (let i = 0; i < 9; i++) {
        const a = u * TAU * 0.5 + (i / 9) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        p.line(c * 7, s * 7, c * 12, s * 12, C[4]);
        p.disc(c * 12, s * 12, 1.5, C[5], 1);
      }
      break;
    case "giot":
      p.shade(-9, -13, 9, 10, (x, y, q) => {
        const w = y < 0 ? 7 * (1 + y / 13) : 7 * Math.sqrt(Math.max(0, 1 - (y / 9) ** 2));
        const e = Math.abs(x) / (w + 0.01);
        if (e > 1) return;
        q.c = e > 0.75 ? C[1] : x < -1 && y > -3 && y < 3 ? WHITE : e > 0.4 ? C[3] : C[4];
      });
      hat(9, t, 0.8, 8, (k, r) =>
        p.disc((r(1) - 0.5) * 16, -6 - k * 14, 1.8 * (1 - k) + 0.3, C[4], 1),
      );
      break;
    case "ho-lo":
      rung(8, C[1], 12);
      p.sprite(HOLO, { "#": C[0], o: C[4], w: C[6], m: C[3] }, -9, -12 + Math.sin(u * TAU), {
        scale: 2,
      });
      break;
    case "so":
      rung(14, C[2], 12);
      p.sprite(SO, { "#": C[1], o: C[5], x: C[1] }, -9, -8 + Math.sin(u * TAU), { scale: 2 });
      break;
    case "loi": {
      // Quả cầu sét đứng yên ở tâm, tia sét bò quanh vỏ.
      p.glow(0, 0, 23, C[3], 1);
      p.disc(0, 0, 9, C[2], 0.9);
      p.disc(0, 0, 7, C[4], 1);
      p.disc(0, 0, 4 + Math.sin(u * TAU) * 1.2, WHITE, 1);
      const nhip = Math.floor(u * 10);
      for (let i = 0; i < 6; i++) {
        const so = (n) => (Math.abs(Math.sin(nhip * 91.7 + i * 37.3 + n * 12.9)) * 437.5) % 1;
        let a = (i / 6) * TAU + so(1);
        let [x, y] = [Math.cos(a) * 7, Math.sin(a) * 7];
        for (let n = 2; n < 6; n++) {
          a += (so(n) - 0.5) * 1.3;
          const d = 7 + (n - 1) * 3.4;
          const [z, w] = [Math.cos(a) * d, Math.sin(a) * d];
          p.line(x, y, z, w, n < 4 ? WHITE : C[5]);
          [x, y] = [z, w];
        }
      }
      break;
    }
    case "khoi":
      hat(26, t, 0.8, 6, (k, r) => {
        const a = r(1) * TAU + k * 2;
        const d = 3 + r(2) * 7;
        p.disc(
          Math.cos(a) * d,
          Math.sin(a) * d,
          3 + 2 * Math.sin(k * Math.PI),
          r(3) < 0.4 ? C[4] : r(3) < 0.7 ? C[3] : C[2],
          0.75,
        );
      });
      break;
    case "nhat":
      for (let i = 0; i < 12; i++) {
        const a = (u * TAU) / 6 + (i / 12) * TAU;
        const l = i % 2 ? 13 : 18;
        p.line(
          Math.cos(a) * 8,
          Math.sin(a) * 8,
          Math.cos(a) * l,
          Math.sin(a) * l,
          C[4],
          (v) => 1 - v * 0.7,
        );
      }
      p.disc(0, 0, 9, C[4], 1);
      p.disc(0, 0, 7, C[5], 1);
      p.disc(0, 0, 4.5, WHITE, 1);
      p.glow(0, 0, 24, C[4], 0.8);
      break;
    default:
      // Đạn pháo: cầu sắt nóng đỏ, lửa cuốn về sau.
      for (const [y, h] of [
        [-4, 12],
        [0, 18],
        [4, 12],
      ])
        p.line(-h - 4 * Math.sin(u * TAU + y), y, 0, y, C[4], (v) => v);
      hat(18, t, 0.8, 9, (k, r) =>
        p.disc(
          -2 - k * 20,
          (r(1) - 0.5) * 9 * (1 - k),
          3.6 * (1 - k) + 0.6,
          k < 0.35 ? C[5] : k < 0.7 ? C[4] : C[3],
          0.8,
        ),
      );
      cau(p, [C[4], ...mau("thep").slice(0, 4), C[4]], 7);
  }
}
