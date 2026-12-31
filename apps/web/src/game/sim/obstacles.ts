import { GROUNDS, spriteSolid } from "../sprite-manifest.ts";

const CELL = 150;
/** Đạo cụ cách mép ô ít nhất chừng này. */
const MARGIN = 30;

export interface Prop {
  key: string;
  x: number;
  y: number;
  flip: boolean;
}

/**
 * Đạo cụ nền của một giới: mỗi ô đất 150×150 luôn ra cùng một đạo cụ ở cùng một chỗ, nên bản đồ
 * vô tận mà không phải lưu. Màn trận vẽ và mô phỏng va chạm cùng đọc từ đây.
 * Đổi cách rải hoặc bán kính cản thì phải tăng LOG_VERSION.
 */
export class Obstacles {
  private readonly keys: readonly string[];
  private readonly radii: readonly number[];
  private readonly offsets: readonly number[];
  private readonly maxRadius: number;
  /** Kết quả của lần `resolve` gần nhất. */
  x = 0;
  y = 0;

  /** `room`: bán kính phòng kín quanh (0, 0) của tháp; bỏ trống là bản đồ vô tận. */
  constructor(
    zoneId: string,
    readonly room = Infinity,
  ) {
    this.keys = GROUNDS.find((g) => g.zoneId === zoneId)?.props ?? [];
    this.radii = this.keys.map((k) => spriteSolid(k)?.radius ?? 0);
    this.offsets = this.keys.map((k) => spriteSolid(k)?.dy ?? 0);
    this.maxRadius = Math.max(0, ...this.radii.map((r, i) => r + (this.offsets[i] ?? 0)));
  }

  private hash(cx: number, cy: number): number {
    return Math.imul(Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663), 2654435761) >>> 0;
  }

  /** Vị trí đạo cụ trong danh sách của giới, -1 là ô trống. */
  private indexOf(h: number): number {
    return this.keys.length === 0 || h % 100 < 35 ? -1 : (h >>> 8) % this.keys.length;
  }

  private propX(cx: number, h: number): number {
    return cx * CELL + MARGIN + ((h >>> 12) % (CELL - MARGIN * 2));
  }

  private propY(cy: number, h: number): number {
    return cy * CELL + MARGIN + ((h >>> 20) % (CELL - MARGIN * 2));
  }

  /** Mọi đạo cụ ở các ô chạm vào khung (x, y, w, h), nới thêm một ô mỗi phía. */
  within(x: number, y: number, w: number, h: number): Prop[] {
    const out: Prop[] = [];
    for (let cy = Math.floor(y / CELL) - 1; cy <= Math.floor((y + h) / CELL) + 1; cy++) {
      for (let cx = Math.floor(x / CELL) - 1; cx <= Math.floor((x + w) / CELL) + 1; cx++) {
        const k = this.hash(cx, cy);
        const key = this.keys[this.indexOf(k)];
        if (key)
          out.push({ key, x: this.propX(cx, k), y: this.propY(cy, k), flip: (k & 128) !== 0 });
      }
    }
    return out;
  }

  /**
   * Đẩy hình tròn (x, y, r) ra khỏi vật cản, ghi vào `this.x`, `this.y`. Đẩy theo phương xuyên
   * tâm nên đi chéo vào cây sẽ trượt quanh. Trả false nếu vẫn kẹt giữa hai vật cản.
   */
  resolve(x: number, y: number, r: number): boolean {
    this.x = x;
    this.y = y;
    for (let pass = 0; pass < 3; pass++) if (!this.push(r)) return true;
    return !this.push(r);
  }

  /** Một lượt đẩy qua các ô lân cận. Trả true nếu có chạm. */
  private push(r: number): boolean {
    const reach = r + this.maxRadius;
    const x1 = Math.floor((this.x + reach) / CELL);
    const y1 = Math.floor((this.y + reach) / CELL);
    let hit = false;
    const far = Math.hypot(this.x, this.y);
    const edge = this.room - r;
    if (far > edge + 0.01) {
      this.x *= edge / far;
      this.y *= edge / far;
      hit = true;
    }
    for (let cy = Math.floor((this.y - reach) / CELL); cy <= y1; cy++) {
      for (let cx = Math.floor((this.x - reach) / CELL); cx <= x1; cx++) {
        const h = this.hash(cx, cy);
        const k = this.indexOf(h);
        const solid = this.radii[k] ?? 0;
        if (solid === 0) continue;
        const ox = this.propX(cx, h);
        const oy = this.propY(cy, h) + (this.offsets[k] ?? 0);
        const dx = this.x - ox;
        const dy = this.y - oy;
        const min = solid + r;
        const d2 = dx * dx + dy * dy;
        // Nới một chút để vị trí vừa đẩy ra không bị tính là còn chạm vì sai số.
        if (d2 >= min * min - 0.01) continue;
        const d = Math.sqrt(d2);
        this.x = d > 0 ? ox + (dx / d) * min : ox + min;
        this.y = d > 0 ? oy + (dy / d) * min : oy;
        hit = true;
      }
    }
    return hit;
  }
}
