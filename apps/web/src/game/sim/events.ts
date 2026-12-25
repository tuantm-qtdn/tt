import type { Matchup } from "@tt/shared";

/** Khắc chế của đòn trúng, để tô màu số sát thương. */
const MATCHUPS: readonly Matchup[] = ["neutral", "counters", "clash", "countered"];

/**
 * Hàng đợi vòng cho sự kiện vẽ (hiệu ứng, số sát thương). Mô phỏng ghi, Phaser đọc rồi xả mỗi frame.
 * Kích thước cố định; đầy thì ghi đè cái cũ nhất, không cấp phát thêm.
 */
export class FxQueue {
  readonly kind: Int16Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  /** Bán kính vùng ảnh hưởng, để Phaser phóng hiệu ứng cho vừa. */
  readonly size: Float32Array;
  private head = 0;
  count = 0;

  constructor(readonly capacity: number) {
    this.kind = new Int16Array(capacity);
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
  }

  push(kind: number, x: number, y: number, size: number): void {
    const i = (this.head + this.count) % this.capacity;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.size[i] = size;
    if (this.count < this.capacity) this.count++;
    else this.head = (this.head + 1) % this.capacity;
  }

  /** Gọi fn cho từng sự kiện theo thứ tự rồi xóa hàng đợi. */
  drain(fn: (kind: number, x: number, y: number, size: number) => void): void {
    for (let k = 0; k < this.count; k++) {
      const i = (this.head + k) % this.capacity;
      fn(this.kind[i] ?? 0, this.x[i] ?? 0, this.y[i] ?? 0, this.size[i] ?? 0);
    }
    this.head = 0;
    this.count = 0;
  }
}

export class DamageQueue {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly value: Float32Array;
  readonly crit: Uint8Array;
  readonly matchup: Uint8Array;
  private head = 0;
  count = 0;

  constructor(readonly capacity: number) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.value = new Float32Array(capacity);
    this.crit = new Uint8Array(capacity);
    this.matchup = new Uint8Array(capacity);
  }

  push(x: number, y: number, value: number, crit: boolean, matchup: Matchup): void {
    const i = (this.head + this.count) % this.capacity;
    this.x[i] = x;
    this.y[i] = y;
    this.value[i] = value;
    this.crit[i] = crit ? 1 : 0;
    this.matchup[i] = MATCHUPS.indexOf(matchup);
    if (this.count < this.capacity) this.count++;
    else this.head = (this.head + 1) % this.capacity;
  }

  drain(fn: (x: number, y: number, value: number, crit: boolean, matchup: Matchup) => void): void {
    for (let k = 0; k < this.count; k++) {
      const i = (this.head + k) % this.capacity;
      fn(
        this.x[i] ?? 0,
        this.y[i] ?? 0,
        this.value[i] ?? 0,
        this.crit[i] === 1,
        MATCHUPS[this.matchup[i] ?? 0] ?? "neutral",
      );
    }
    this.head = 0;
    this.count = 0;
  }
}
