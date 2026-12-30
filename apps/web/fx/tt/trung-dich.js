// Đòn đơn trúng đích: chớp, vòng sáng, rồi mảnh văng theo chất của chiêu.
import { bolt, Lights, P, Particles, Rng, sparkle } from "pixelfx";
import { chu, clamp, mau, TAU, vong, WHITE } from "./_lib.js";

const R = 34;
export const meta = {
  name: "Trúng đích",
  size: [88, 88],
  origin: [44, 44],
  duration: 0.55,
  loop: false,
  options: { he: "kim", kieu: "kiem", seed: 1 },
};

function manh(p, C, kieu, x, y, a, s) {
  const [c, n] = [Math.cos(a), Math.sin(a)];
  switch (kieu) {
    case "la":
      p.beam(x - c * s, y - n * s, x + c * s, y + n * s, s * 0.9, C[3]);
      p.line(x - c * s, y - n * s, x + c * s, y + n * s, C[5]);
      break;
    case "giot":
      p.disc(x, y, s * 0.55, C[4], 1);
      p.px(x - 1, y - 1, WHITE);
      break;
    case "sao":
      sparkle(p, x, y, s * 0.9, C[6], C[4], 0.5);
      break;
    case "lua":
      p.disc(x, y, s * 0.6, C[4], 1);
      p.disc(x, y, s * 0.3, C[6], 1);
      p.glow(x, y, s * 1.6, C[3], 0.5);
      break;
    default:
      p.line(x - c * s, y - n * s, x + c * s, y + n * s, C[5]);
  }
}

export function create(o) {
  const C = mau(o.he);
  const G = new Rng(o.seed);
  const ps = new Particles({ rng: G, haze: C[3] });
  const lights = new Lights();
  lights.add(0, 0, 40, C[3], 0.9, 0.3);
  for (let i = 0; i < 20; i++) {
    const a = G.range(0, TAU);
    const v = G.range(60, 220);
    ps.spawn(
      P.MOTE,
      0,
      0,
      Math.cos(a) * v,
      Math.sin(a) * v,
      G.range(0.15, 0.35),
      G.pick([C[6], C[5], C[4]]),
      G.range(0.5, 1),
    );
  }
  const bits = Array.from({ length: 9 }, (_, i) => ({
    a: ((i + G.range(-0.3, 0.3)) / 9) * TAU,
    d: G.range(20, R),
    s: G.range(3, 5.5),
    w: G.range(-6, 6),
  }));
  const tia = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * TAU + 0.4;
    return bolt(G, 0, 0, Math.cos(a) * R, Math.sin(a) * R);
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      if (t >= meta.duration) return;
      const k = clamp(t / 0.42);
      const e = 1 - (1 - k) ** 2;
      const a = clamp((0.5 - t) / 0.25);
      if (t < 0.07) p.disc(0, 0, 12, WHITE, 1);
      if (o.kieu === "kiem") {
        // Hai nhát chéo khép lại.
        for (const s of [-1, 1]) {
          const l = R * clamp(t / 0.08 - (s > 0 ? 0.5 : 0));
          p.beam(-l, -l * 0.55 * s, l, l * 0.55 * s, 4 * a, C[4], a);
          p.line(-l, -l * 0.55 * s, l, l * 0.55 * s, WHITE, a);
        }
        p.glow(0, 0, 26, C[4], 0.7 * a);
      } else if (o.kieu === "loi") {
        if (Math.floor(t * 26) % 3 !== 2)
          for (const b of tia) p.polyline(b, t < 0.2 ? WHITE : C[4], a);
        vong(p, R * e, C[4], a * 0.8, 0.5);
      } else if (o.kieu === "chu") {
        vong(p, 18 + 12 * e, C[4], a, 0.6);
        chu(p, 1, 0, 0, t < 0.12 ? WHITE : C[5], 3);
        p.glow(0, 0, 26, C[3], 0.7 * a);
      } else vong(p, R * e, t < 0.15 ? WHITE : C[4], a, 0.6);
      if (o.kieu !== "chu")
        for (const b of bits)
          if (a > 0.05)
            manh(
              p,
              C,
              o.kieu,
              Math.cos(b.a) * b.d * e,
              Math.sin(b.a) * b.d * e + k * k * 6,
              b.a + b.w * t,
              b.s * (1 - k * 0.5),
            );
      ps.draw(p);
      lights.draw(p);
    },
  };
}
