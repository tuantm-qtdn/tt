// Tử Điện Cuồng Long cắn trúng: đầu rồng điện há miệng táp xuống, thân uốn phía trên, sét tóe ra.
import { bolt, Rng } from "pixelfx";
import { clamp, mau, TAU, vong, WHITE } from "./_lib.js";

const DAU = [
  "....#.........#....",
  "...#w#.......#w#...",
  "...#ow#.....#wo#...",
  "....#ow#...#wo#....",
  "#....#oo###oo#....#",
  "##...#ooooooo#...##",
  ".#o##ooo.o.ooo##o#.",
  "..#ooeeoooooeeoo#..",
  "..#oweeooooweeoo#..",
  ".#.#oooooooooooo.#.",
  "....#ooowowooo#....",
  "...#.#ooooooo#.#...",
  "......#ooooo#......",
  ".....#wrrrrrw#.....",
  ".....#rwrrrwr#.....",
  "......#rrrrr#......",
  "......#wrrrw#......",
  ".......#ooo#.......",
  "........###........",
];
export const meta = {
  name: "Rồng điện",
  size: [112, 142],
  origin: [56, 98],
  reach: 26,
  duration: 0.6,
  loop: false,
  options: { he: "am", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const L = mau("loi");
  const G = new Rng(o.seed);
  const set = Array.from({ length: 6 }, (_, i) => {
    const g = (i / 6) * TAU + G.range(-0.3, 0.3);
    const d = 34 + (i % 3) * 5;
    return [0, 1].map(() =>
      bolt(G, Math.cos(g) * 9, Math.sin(g) * 9, Math.cos(g) * d, Math.sin(g) * d, { depth: 3 }),
    );
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
    },
    draw(p) {
      if (t >= meta.duration) return;
      const k = clamp(t / 0.12);
      const a = clamp((0.56 - t) / 0.22);
      const y = -8 - 34 * (1 - k * k);
      // Thân rồng uốn từ trên xuống, vảy sáng tối xen nhau.
      for (let i = 26; i >= 0; i--) {
        const u = i / 26;
        const x = Math.sin(u * 7 - t * 14) * 15 * u;
        const by = y - 14 - u * 52;
        if (by < -92) continue;
        p.disc(x, by, 9 * (1 - u * 0.65), C[1], a);
        p.disc(x, by, 7 * (1 - u * 0.65), i % 3 ? C[3] : C[4], a);
        if (i % 3 === 0) p.line(x, by, x + 6 * (1 - u), by - 4, L[5], a);
      }
      p.glow(0, y, 34, C[3], 0.7 * a);
      const pal = { "#": C[1], o: C[3], w: C[5], e: t < 0.3 ? WHITE : L[4], r: C[0] };
      p.sprite(DAU, pal, -19, y - 22, { a, scale: 2 });
      if (k >= 1) {
        vong(p, 26 * clamp((t - 0.12) / 0.1), L[4], a, 0.5);
        const pha = Math.floor(t * 14);
        set.forEach((pts, i) => {
          if ((i + pha) % 3 === 0) return;
          p.polyline(pts[pha % 2], L[5], a);
        });
      }
    },
  };
}
