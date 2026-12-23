/**
 * Lưới không gian cho va chạm (mục 2.8): xây lại mỗi bước bằng danh sách liên kết trong mảng,
 * không cấp phát bộ nhớ. Bản đồ không có biên nên ô được băm vào bảng cố định; hai ô trùng
 * khóa chỉ làm truy vấn kiểm tra thêm vài phần tử, không sai kết quả.
 */
export class SpatialHash {
  readonly cell: number;
  private readonly mask: number;
  private readonly heads: Int32Array;
  private readonly next: Int32Array;

  constructor(capacity: number, cellSize: number, tableBits = 10) {
    this.cell = cellSize;
    this.mask = (1 << tableBits) - 1;
    this.heads = new Int32Array(1 << tableBits).fill(-1);
    this.next = new Int32Array(capacity).fill(-1);
  }

  key(cx: number, cy: number): number {
    return (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & this.mask;
  }

  clear(): void {
    this.heads.fill(-1);
  }

  insert(i: number, x: number, y: number): void {
    const k = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell));
    this.next[i] = this.heads[k] ?? -1;
    this.heads[k] = i;
  }

  /**
   * Ghi chỉ số các phần tử trong các ô phủ hình vuông tâm (x, y) cạnh 2r vào `out`.
   * Trả số phần tử đã ghi (tối đa out.length). Người gọi tự lọc theo khoảng cách thật.
   */
  query(x: number, y: number, r: number, out: Int32Array): number {
    const c = this.cell;
    const x0 = Math.floor((x - r) / c);
    const x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c);
    const y1 = Math.floor((y + r) / c);
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        let i = this.heads[this.key(cx, cy)] ?? -1;
        while (i !== -1) {
          if (n >= out.length) return n;
          out[n++] = i;
          i = this.next[i] ?? -1;
        }
      }
    }
    return n;
  }
}
