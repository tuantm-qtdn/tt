import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Arrow } from "./Arrow.tsx";

const GAP = 6;
/** Hàng được cao thêm tối đa chừng này để lấp chỗ trống trước khi hở đáy. */
const STRETCH = 14;

/** Số hàng vừa trong `height` px và chiều cao mỗi hàng. */
export function gridRows(height: number, row: number): { rows: number; high: number } {
  const rows = Math.max(1, Math.floor((height + GAP) / (row + GAP)));
  // Chừa 4 px cho viền khung nằm ngoài ô.
  const fit = Math.floor((height - 4 - (rows - 1) * GAP) / rows);
  return { rows, high: Math.max(row, Math.min(row + STRETCH, fit)) };
}

export interface PagedGridProps<T> {
  label: string;
  list: readonly T[];
  cols: number;
  /** Chiều cao tối thiểu của một hàng, px. */
  row: number;
  render: (item: T) => ReactNode;
  /** Vị trí của mục phải thấy ngay khi mở. */
  start?: number;
  /** Phần bên trái nút lật trang. */
  extra?: ReactNode;
}

/**
 * Lưới tự đo chỗ trống của khung cha rồi chia trang, nên dài mấy cũng không phải cuộn. Khung cha
 * phải là cột flex có chiều cao xác định.
 */
export function PagedGrid<T>({
  label,
  list,
  cols,
  row,
  render,
  start = 0,
  extra,
}: PagedGridProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const [{ rows, high }, setSize] = useState({ rows: 1, high: row });
  const [turned, setTurned] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize(gridRows(el.clientHeight, row));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [row]);
  const per = rows * cols;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const page = Math.min(turned ?? Math.floor(Math.max(0, start) / per), pages - 1);
  return (
    <>
      <div
        ref={box}
        role="group"
        aria-label={label}
        className="min-h-0 flex-1 overflow-hidden"
        style={{ minHeight: row + 4 }}
      >
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: high }}
        >
          {list.slice(page * per, (page + 1) * per).map(render)}
        </div>
      </div>
      {pages > 1 || extra ? (
        <div className="flex min-h-12 shrink-0 items-center gap-1.5">
          {extra}
          {pages > 1 ? (
            <span className="ml-auto flex items-center gap-1.5">
              <Arrow
                dir={-1}
                label="Trang trước"
                disabled={page === 0}
                onClick={() => setTurned(page - 1)}
              />
              <span className="min-w-11 text-center text-lg">
                {page + 1}/{pages}
              </span>
              <Arrow
                dir={1}
                label="Trang sau"
                disabled={page >= pages - 1}
                onClick={() => setTurned(page + 1)}
              />
            </span>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
