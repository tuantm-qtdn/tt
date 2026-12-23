/** Một nút trên cây kéo, phóng to được (Linh mạch, Kinh mạch đồ). */
export interface TreeNode {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly requires: readonly string[];
  /** owned: đã mở; open: mua được ngay; ready: đủ nút trước nhưng thiếu tiền/điểm; locked: chưa mở nút trước. */
  readonly state: "owned" | "open" | "ready" | "locked";
  readonly label: string;
  /** Đã có ít nhất một cấp (nút nhiều cấp có thể vừa active vừa mua tiếp được). */
  readonly active?: boolean;
  /** Chữ nhỏ dưới nút, ví dụ "3/10". */
  readonly badge?: string | undefined;
}

/** Khoảng cách giữa hai ô lưới, px ở tỉ lệ 1. */
export const CELL = 76;
export const NODE = 52;

export interface Bounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function treeBounds(nodes: readonly { x: number; y: number }[]): Bounds {
  if (nodes.length === 0) return { minX: 0, minY: 0, width: CELL, height: CELL };
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return {
    minX,
    minY,
    width: (Math.max(...xs) - minX + 1) * CELL,
    height: (Math.max(...ys) - minY + 1) * CELL,
  };
}

/** Tâm nút trong khung nội dung. */
export const nodeCenter = (n: { x: number; y: number }, b: Bounds) => ({
  cx: (n.x - b.minX + 0.5) * CELL,
  cy: (n.y - b.minY + 0.5) * CELL,
});

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2;
export const clampScale = (s: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Phóng quanh điểm (px, py) của khung nhìn: điểm đó giữ nguyên vị trí. */
export function zoomAt(
  view: { x: number; y: number; scale: number },
  factor: number,
  px: number,
  py: number,
): { x: number; y: number; scale: number } {
  const scale = clampScale(view.scale * factor);
  const k = scale / view.scale;
  return { scale, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** Trạng thái chung cho nút có điều kiện "nút trước" và giá. */
export function nodeState(
  owned: boolean,
  prereqMet: boolean,
  affordable: boolean,
): TreeNode["state"] {
  if (owned) return "owned";
  if (!prereqMet) return "locked";
  return affordable ? "open" : "ready";
}
