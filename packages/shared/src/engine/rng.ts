/**
 * RNG có seed cho engine (sfc32, seed qua splitmix32). Cùng seed luôn ra cùng dãy số trên mọi
 * trình duyệt và trên Node, vì chỉ dùng phép toán số nguyên 32 bit.
 *
 * Trạng thái là 4 số nguyên nên lưu được vào ảnh chụp trận (IndexedDB) rồi chạy tiếp đúng chỗ.
 */
export type RngState = readonly [number, number, number, number];

/** Băm chuỗi hoặc số thành 32 bit (FNV-1a). */
function hash32(input: string | number): number {
  const s = typeof input === "number" ? `n:${input}` : `s:${input}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function splitmix32(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (x + 0x9e3779b9) >>> 0;
    let z = x;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  private constructor(state: RngState) {
    [this.a, this.b, this.c, this.d] = state;
  }

  static fromSeed(seed: string | number): Rng {
    const sm = splitmix32(hash32(seed));
    const rng = new Rng([sm(), sm(), sm(), sm()]);
    // Bỏ vài số đầu để trộn đều trạng thái.
    for (let i = 0; i < 12; i++) rng.nextUint32();
    return rng;
  }

  static fromState(state: RngState): Rng {
    return new Rng(state);
  }

  get state(): RngState {
    return [this.a, this.b, this.c, this.d];
  }

  nextUint32(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
    this.d = (this.d + 1) >>> 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
    this.c = (this.c + t) >>> 0;
    return t;
  }

  /** Số thực trong [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Số thực trong [min, max). */
  float(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Số nguyên trong [min, max], cả hai đầu. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`int(${min}, ${max}): cần hai số nguyên và max >= min`);
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** true với xác suất p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError("pick: mảng rỗng");
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Chọn theo trọng số; phần tử trọng số 0 không bao giờ được chọn. */
  weighted<T>(items: readonly T[], weight: (item: T) => number): T {
    let total = 0;
    for (const it of items) {
      const w = weight(it);
      if (!(w >= 0)) throw new RangeError("weighted: trọng số phải >= 0");
      total += w;
    }
    if (total <= 0) throw new RangeError("weighted: tổng trọng số bằng 0");
    let r = this.next() * total;
    for (const it of items) {
      const w = weight(it);
      if (w === 0) continue;
      r -= w;
      if (r < 0) return it;
    }
    // Sai số làm tròn: trả phần tử cuối có trọng số dương.
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i] as T;
      if (weight(it) > 0) return it;
    }
    throw new RangeError("weighted: không chọn được");
  }

  /** Trả mảng mới đã xáo (Fisher-Yates), không đổi mảng gốc. */
  shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [out[i], out[j]] = [out[j] as T, out[i] as T];
    }
    return out;
  }

  /**
   * Nhánh RNG độc lập theo nhãn (vd "spawn", "levelup"). Rút số ở nhánh này không làm lệch
   * nhánh khác, nên thêm một lần roll ở chỗ này không đổi kết quả ở chỗ kia.
   */
  fork(label: string): Rng {
    return Rng.fromSeed(`${this.a}:${this.b}:${this.c}:${this.d}:${label}`);
  }
}
