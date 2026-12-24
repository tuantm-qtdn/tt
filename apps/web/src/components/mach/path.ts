/** Đường cong trên sơ đồ mạch, tính bằng px của sơ đồ. */
export type Pt = readonly [x: number, y: number];

const STEPS = 40;

/** Các điểm trên một đường Bezier bậc ba, không gồm điểm đầu. */
export function cubic(a: Pt, b: Pt, c: Pt, d: Pt, steps = STEPS): Pt[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    const u = 1 - t;
    const at = (k: 0 | 1) =>
      u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
    return [at(0), at(1)] as const;
  });
}

/**
 * Đọc đường viết kiểu SVG, chỉ có L và C tọa độ tuyệt đối ("L10 20 C1 2 3 4 5 6"), thành dãy điểm
 * bắt đầu từ `from`.
 */
export function parsePath(from: Pt, d: string): Pt[] {
  const out: Pt[] = [from];
  for (const [, cmd, args = ""] of d.matchAll(/([LC])([^LC]*)/g)) {
    const n = args.trim().split(/\s+/).map(Number);
    const pts: Pt[] = [];
    for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i] ?? 0, n[i + 1] ?? 0]);
    let last = out.at(-1) ?? from;
    if (cmd === "L") out.push(...pts);
    else
      for (let i = 0; i + 2 < pts.length; i += 3) {
        const [b, c, e] = pts.slice(i, i + 3) as [Pt, Pt, Pt];
        out.push(...cubic(last, b, c, e));
        last = e;
      }
  }
  return out;
}

/** Lật trái phải quanh trục x = 0. */
export const flipPath = (d: string): string =>
  d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${-Number(x)} ${y}`);

/** Cắt đường thành `n` đoạn dài bằng nhau; cuối đoạn này là đầu đoạn sau. */
export function splitEven(line: readonly Pt[], n: number): Pt[][] {
  const len = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = line.slice(1).reduce((s, p, i) => s + len(line[i] ?? p, p), 0);
  const step = total / n;
  const first = line[0] ?? ([0, 0] as const);
  const out: Pt[][] = [];
  let cur: Pt[] = [first];
  let at = first;
  let left = step;
  for (const p of line.slice(1)) {
    let d = len(at, p);
    while (d > left && out.length < n - 1) {
      const k = left / d;
      at = [at[0] + (p[0] - at[0]) * k, at[1] + (p[1] - at[1]) * k];
      out.push([...cur, at]);
      cur = [at];
      d = len(at, p);
      left = step;
    }
    left -= d;
    cur.push(p);
    at = p;
  }
  return [...out, cur];
}

/** Đường nối cong đều giữa hai điểm; `bend` là độ võng, dấu chọn phía. */
export function bendLine(a: Pt, b: Pt, bend: number): Pt[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const k = (bend * 4) / 3 / (Math.hypot(dx, dy) || 1);
  const mid = (t: number): Pt => [a[0] + dx * t + dy * k, a[1] + dy * t - dx * k];
  return [a, ...cubic(a, mid(1 / 3), mid(2 / 3), b)];
}
