import { bendLine, cubic, type Pt } from "./path.ts";

/** Vẽ hình nền của sơ đồ: path là chuỗi SVG, fill hoặc edge bỏ trống thì không vẽ phần đó. */
export interface Painter {
  path: (d: string, fill?: string | null, edge?: string | null) => void;
  circle: (x: number, y: number, r: number, fill?: string | null, edge?: string | null) => void;
  /** Nét dày có viền, dùng cho thân rồng. */
  body: (d: string, width: number, fill: string, edge: string) => void;
}

/** Nút trên sơ đồ: tâm và đường kính (mặc định NODE). */
export type Spot = readonly [x: number, y: number, size?: number];
export const NODE = 48;

export interface MachGroup {
  readonly name: string;
  /** Chữ nhỏ dưới tên trên nút nhảy tới hình. */
  readonly sub?: string;
  readonly color: string;
  readonly nodes: readonly string[];
}

/** Bố cục của một sơ đồ. Khóa của `bends` và `lines` là "nút trước>nút sau". */
export interface MachMap {
  readonly spots: Readonly<Record<string, Spot>>;
  /** Độ võng của đường nối, hoặc hai điểm điều khiển khi phải vòng tránh. */
  readonly bends: Readonly<Record<string, number | readonly [Pt, Pt]>>;
  /** Đường vẽ sẵn, dùng thay cho `bends`. */
  readonly lines?: Readonly<Record<string, readonly Pt[]>>;
  readonly groups: readonly MachGroup[];
  readonly art: (p: Painter) => void;
}

export interface MachNode {
  readonly id: string;
  readonly requires: readonly string[];
  readonly anyOf?: readonly string[] | undefined;
  /** owned: đã xong; open: mua được ngay; ready: đủ nút trước nhưng thiếu tiền/điểm; locked: chưa tới. */
  readonly state: "owned" | "open" | "ready" | "locked";
  /** 0..1, vành vàng quanh nút. Lớn hơn 0 là đã mở. */
  readonly progress: number;
  readonly label: string;
  /** Chữ nhỏ dưới nút, ví dụ "3/10". */
  readonly badge?: string;
}

/** one: nút trước duy nhất; all: một trong nhiều nút trước, cần đủ; any: đường tắt hai chiều. */
export type LinkKind = "one" | "all" | "any";
export interface Link {
  readonly from: string;
  readonly to: string;
  readonly kind: LinkKind;
}

export function linksOf(nodes: readonly Pick<MachNode, "id" | "requires" | "anyOf">[]): Link[] {
  const out: Link[] = [];
  const seen = new Set<string>();
  for (const n of nodes) {
    for (const from of n.requires)
      out.push({ from, to: n.id, kind: n.requires.length > 1 ? "all" : "one" });
    for (const from of n.anyOf ?? []) {
      if (seen.has(`${n.id}>${from}`)) continue;
      seen.add(`${from}>${n.id}`);
      out.push({ from, to: n.id, kind: "any" });
    }
  }
  return out;
}

/** Đường đi của một mối nối. Độ võng ghi theo chiều nào cũng được. */
export function lineOf(map: MachMap, from: string, to: string): readonly Pt[] {
  const ready = map.lines?.[`${from}>${to}`];
  if (ready) return ready;
  const a = map.spots[from];
  const b = map.spots[to];
  if (!a || !b) return [];
  const back = map.bends[`${to}>${from}`];
  const bend = map.bends[`${from}>${to}`] ?? (typeof back === "number" ? -back : back) ?? 0;
  const p: Pt = [a[0], a[1]];
  const q: Pt = [b[0], b[1]];
  return typeof bend === "number" ? bendLine(p, q, bend) : [p, ...cubic(p, bend[0], bend[1], q)];
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Khung bao các nút, chừa `pad` mỗi phía; làm chẵn vì hình vẽ ở nửa cỡ. */
export function boxOf(map: MachMap, ids: readonly string[], pad: number): Box {
  const pts = ids.map((id): Spot => map.spots[id] ?? [0, 0]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.floor((Math.min(...xs) - pad) / 2) * 2;
  const y = Math.floor((Math.min(...ys) - pad) / 2) * 2;
  return {
    x,
    y,
    w: Math.ceil((Math.max(...xs) + pad - x) / 2) * 2,
    h: Math.ceil((Math.max(...ys) + pad - y) / 2) * 2,
  };
}

/** Khung nhìn: sơ đồ (gốc ở góc `world`) được phóng `scale` rồi dời (x, y). */
export interface View {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}
export const MIN_SCALE = 0.15;
export const MAX_SCALE = 2;
/** Nhỏ hơn mức này thì ẩn chữ dưới nút vì không đọc được. */
export const BADGE_SCALE = 0.55;

/** Đặt `box` vào giữa khung w × h, vừa khít nhưng không phóng quá 1 và không thu quá `floor`. */
export function fitView(box: Box, world: Box, w: number, h: number, floor = MIN_SCALE): View {
  const scale = Math.max(floor, Math.min(1, w / box.w, h / box.h));
  return {
    scale,
    x: w / 2 - (box.x + box.w / 2 - world.x) * scale,
    y: h / 2 - (box.y + box.h / 2 - world.y) * scale,
  };
}

/** Phóng quanh điểm (px, py) của khung nhìn: điểm đó giữ nguyên vị trí. */
export function zoomAt(view: View, factor: number, px: number, py: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor));
  const k = scale / view.scale;
  return { scale, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** Nút gần điểm chạm nhất, lệch mép nút tối đa `slack` px trên màn, để nút thu nhỏ vẫn dễ bấm. */
export function nodeAt(
  map: MachMap,
  world: Box,
  view: View,
  px: number,
  py: number,
  slack = 14,
): string | null {
  const x = (px - view.x) / view.scale + world.x;
  const y = (py - view.y) / view.scale + world.y;
  let best: string | null = null;
  let min = slack / view.scale;
  for (const [id, [cx, cy, size = NODE]] of Object.entries(map.spots)) {
    const d = Math.hypot(cx - x, cy - y) - size / 2;
    if (d < min) {
      min = d;
      best = id;
    }
  }
  return best;
}

/** Lần ngược các nút trước còn thiếu, tới nút gần gốc nhất đang chặn `id`. */
export function blockerOf(
  id: string,
  requires: (id: string) => readonly string[],
  opened: (id: string) => boolean,
): string {
  const missing = requires(id).find((r) => !opened(r));
  return missing === undefined ? id : blockerOf(missing, requires, opened);
}

/** Mục đứng sau `current`, hết thì vòng lại đầu; null khi không còn mục nào khác. */
export function nextIn(ids: readonly string[], current: string): string | null {
  const next = ids[(ids.indexOf(current) + 1) % ids.length];
  return next === undefined || next === current ? null : next;
}

/** Trạng thái chung cho nút có điều kiện "nút trước" và giá. */
export function nodeState(
  owned: boolean,
  prereqMet: boolean,
  affordable: boolean,
): MachNode["state"] {
  if (owned) return "owned";
  if (!prereqMet) return "locked";
  return affordable ? "open" : "ready";
}
