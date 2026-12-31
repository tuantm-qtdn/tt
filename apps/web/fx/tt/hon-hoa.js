// Truy Hồn Phù trúng đích: hồn hỏa bùng lên, đầu lâu lửa há miệng bay vọt, phù cháy thành tro.
import { P, Particles, Rng } from "pixelfx";
import { clamp, luaDung, mau, TAU, vong, WHITE } from "./_lib.js";

const SO = [
  "..#######..",
  ".#ooooooo#.",
  "#ooowwwooo#",
  "#owwooowwo#",
  "#oxxxoxxxo#",
  "#oxexoxexo#",
  "#ooxxoxxoo#",
  ".#ooooooo#.",
  "..#oxoxo#..",
  "..#o#o#o#..",
];
const HAM = ["..#o#o#o#..", "..#ooooo#..", "...#####..."];
export const meta = {
  name: "Hồn hỏa",
  size: [88, 108],
  origin: [44, 72],
  reach: 28,
  duration: 0.7,
  loop: false,
  options: { he: "ngoc", seed: 1 },
};

export function create(o) {
  const C = mau(o.he);
  const H = mau("huyet");
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[2] });
  for (let i = 0; i < 26; i++) {
    const a = G.range(0, TAU);
    const v = G.range(40, 130);
    const c = G.pick([C[5], C[4], H[3], H[4]]);
    const [vx, vy] = [Math.cos(a) * v, Math.sin(a) * v - 50];
    ps.spawn(P.MOTE, 0, 0, vx, vy, G.range(0.25, 0.6), c, G.range(0.7, 1.5));
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const s = clamp(t / 0.12);
      const a = clamp((0.64 - t) / 0.28);
      vong(p, 28 * (1 - (1 - s) ** 2), s < 1 ? WHITE : C[4], a, 0.5);
      for (let i = 0; i < 7; i++) {
        const g = (i / 7) * TAU + 0.2;
        const [x, y] = [Math.cos(g) * 19 * s, Math.sin(g) * 19 * s];
        luaDung(p, C, x, y, (15 + (i % 3) * 4) * a * s, 4, t, i);
      }
      const y = -8 - 34 * clamp(t / 0.6) ** 0.8;
      luaDung(p, C, 0, y + 9, 32 * s, 11, t, 3);
      const pal = { "#": C[1], o: C[4], w: WHITE, x: C[0], e: H[4] };
      const mo = 2 + 5 * Math.sin(clamp(t / 0.5) * Math.PI);
      p.sprite(HAM, pal, -5, y + 3 + mo, { a });
      p.sprite(SO, pal, -5, y - 6, { a });
      p.glow(0, y, 26, C[3], 0.6 * a);
      ps.draw(p);
    },
  };
}
