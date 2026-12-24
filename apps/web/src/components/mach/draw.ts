import type { Pt } from "./path.ts";
import {
  type Box,
  lineOf,
  type Link,
  type MachMap,
  type MachNode,
  type Painter,
} from "./mach-map.ts";

/** Mọi thứ vẽ ở nửa cỡ rồi phóng 2 lần, để nét tròn và cong vẫn ra kiểu pixel. */
const HALF = 2;

const INK = "#0d111a";
export const mix = (a: string, b: string, t: number): string =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(
        Number.parseInt(a.slice(i, i + 2), 16) * (1 - t) +
          Number.parseInt(b.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

function sheet(w: number, h: number): CanvasRenderingContext2D | null {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
}

/** Hình nền (kiếm, khiên, sen...), chỉ vẽ một lần cho mỗi sơ đồ. */
export function drawArt(map: MachMap, world: Box): HTMLCanvasElement | null {
  const w = world.w / HALF;
  const h = world.h / HALF;
  const out = sheet(w, h);
  const g = sheet(w, h);
  if (!out || !g) return null;
  // Vẽ từng nét ra lớp riêng rồi ngưỡng độ mờ, để mép răng cưa rõ ô như hình pixel.
  const stamp = (path: Path2D, color: string, line: number | null) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(1 / HALF, 0, 0, 1 / HALF, -world.x / HALF, -world.y / HALF);
    g.lineJoin = "round";
    g.lineCap = "round";
    if (line === null) {
      g.fillStyle = color;
      g.fill(path);
    } else {
      g.lineWidth = line;
      g.strokeStyle = color;
      g.stroke(path);
    }
    const d = g.getImageData(0, 0, w, h);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = (d.data[i] ?? 0) > 110 ? 255 : 0;
    g.putImageData(d, 0, 0);
    out.drawImage(g.canvas, 0, 0);
  };
  const shape = (p: Path2D, fill?: string | null, edge?: string | null) => {
    if (fill) stamp(p, fill, null);
    if (edge) stamp(p, edge, 3);
  };
  const painter: Painter = {
    path: (d, fill, edge) => shape(new Path2D(d), fill, edge),
    circle: (x, y, r, fill, edge) => {
      const p = new Path2D();
      p.arc(x, y, r, 0, Math.PI * 2);
      shape(p, fill, edge);
    },
    body: (d, width, fill, edge) => {
      const p = new Path2D(d);
      stamp(p, edge, width + 6);
      stamp(p, fill, width);
    },
  };
  map.art(painter);
  return out.canvas;
}

export interface LinkLine extends Link {
  /** Điểm ở nửa cỡ, cách nhau một ô. */
  readonly dots: readonly Pt[];
}

/** Các ô pixel dọc mỗi đường nối. */
export function linkLines(map: MachMap, world: Box, links: readonly Link[]): LinkLine[] {
  return links.map((l) => {
    const line = lineOf(map, l.from, l.to);
    const dots: Pt[] = [];
    line.slice(1).forEach((q, i) => {
      const p = line[i] ?? q;
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2));
      for (let k = 0; k <= n; k++) {
        const x = Math.round((p[0] + ((q[0] - p[0]) * k) / n - world.x) / HALF);
        const y = Math.round((p[1] + ((q[1] - p[1]) * k) / n - world.y) / HALF);
        const last = dots.at(-1);
        if (!last || last[0] !== x || last[1] !== y) dots.push([x, y]);
      }
    });
    return { ...l, dots };
  });
}

/** Vẽ nền và mọi đường nối. Đường đã thông vẽ sau cùng để nằm trên. */
export function drawLinks(
  g: CanvasRenderingContext2D,
  art: HTMLCanvasElement | null,
  lines: readonly LinkLine[],
  opened: ReadonlySet<string>,
): void {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  if (art) g.drawImage(art, 0, 0);
  const dot = ([x, y]: Pt, size: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x - (size >> 1), y - (size >> 1), size, size);
  };
  const lit = (l: Link) => opened.has(l.from) && opened.has(l.to);
  for (const l of [...lines].sort((a, b) => Number(lit(a)) - Number(lit(b)))) {
    const on = lit(l);
    const half = opened.has(l.from) || (l.kind === "any" && opened.has(l.to));
    for (const p of l.dots) dot(p, on ? 5 : 4, INK);
    l.dots.forEach((p, i) => {
      if (on) dot(p, 3, "#3f8fc0");
      else if (l.kind === "any") {
        if (i % 6 < 2) dot(p, 2, half ? "#f3c969" : "#8d7a4c");
      } else if (half) dot(p, 2, "#4fd1a1");
      else if (i % 5 < 3) dot(p, 2, "#5d6d8c");
    });
    if (on) for (const p of l.dots) dot(p, 1, "#c8efff");
    const mid = l.dots[l.dots.length >> 1];
    if (l.kind === "all" && mid) {
      dot(mid, 9, INK);
      dot(mid, 7, on ? "#7dd3fc" : "#b4bdd0");
      dot(mid, 3, "#161c28");
    }
  }
}

const GAP = 26;
/** Đốm sáng chạy dọc đường đã thông, khung thứ `tick`. */
export function drawFlow(
  g: CanvasRenderingContext2D,
  lines: readonly LinkLine[],
  opened: ReadonlySet<string>,
  tick: number,
): void {
  g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  g.fillStyle = "#fff";
  for (const l of lines) {
    if (l.kind === "any" || !opened.has(l.from) || !opened.has(l.to)) continue;
    for (let i = tick % GAP; i < l.dots.length; i += GAP) {
      const p = l.dots[i];
      if (p) g.fillRect(p[0] - 1, p[1] - 1, 3, 3);
    }
  }
}

const RING: Record<MachNode["state"], string> = {
  owned: "#66779a",
  open: "#4fd1a1",
  ready: "#66779a",
  locked: "#3c4860",
};

/** Nút tròn: vành ngoài là tiến độ (vàng) hoặc trạng thái, ruột nhuốm màu của nhánh khi đã mở. */
export function drawDisc(
  c: HTMLCanvasElement,
  size: number,
  node: Pick<MachNode, "state" | "progress">,
  color: string,
  taiji: boolean,
): void {
  const s = Math.round(size / HALF);
  c.width = s;
  c.height = s;
  const g = c.getContext("2d");
  if (!g) return;
  const m = (s - 1) / 2;
  const R = s / 2;
  const own = node.progress > 0;
  const fill = own ? mix("#1b2130", color, 0.34) : node.state === "locked" ? "#1b2230" : "#26324a";
  const shine = mix(fill, "#ffffff", own ? 0.25 : 0.1);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const dx = x - m;
      const dy = y - m;
      const r = Math.hypot(dx, dy);
      if (r > R - 0.1) continue;
      const turn = (Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1;
      if (r > R - 1.1) g.fillStyle = "#0a0d14";
      else if (r > R - 3.4) g.fillStyle = turn < node.progress ? "#f3c969" : RING[node.state];
      else if (r > R - 4.4) g.fillStyle = INK;
      else if (taiji) {
        const q = R - 4.4;
        const up = Math.hypot(dx, dy + q / 2);
        const low = Math.hypot(dx, dy - q / 2);
        const light = up < 2.2 ? false : low < 2.2 ? true : up < q / 2 || (dx > 0 && low >= q / 2);
        g.fillStyle = light ? "#f4ecd8" : "#222c40";
      } else g.fillStyle = dy < 0 && r > R - 6 && Math.abs(dx) < R / 2 ? shine : fill;
      g.fillRect(x, y, 1, 1);
    }
}
