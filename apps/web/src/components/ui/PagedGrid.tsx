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

/** Số cột vừa trong `width` px, ít nhất `least`. */
export const gridCols = (width: number, cell: number, least: number): number =>
  Math.max(least, Math.floor((width + GAP) / (cell + GAP)));

/** Chiều cao thật của hàng ô vuông: lưới chừa 4 px bên phải cho viền khung. */
export const squareRow = (width: number, cols: number): number =>
  (width - 4 - (cols - 1) * GAP) / cols;

export interface PagedGridProps<T> {
  label: string;
  list: readonly T[];
  cols: number;
  /** Bề ngang một ô mong muốn, px: khung rộng (iPad) thì thêm cột cho vừa, không bớt dưới `cols`. */
  cell?: number;
  /** Chiều cao tối thiểu của một hàng, px. */
  row: number;
  render: (item: T) => ReactNode;
  /** Vị trí của mục phải thấy ngay khi mở. */
  start?: number;
  /** Ô vuông: giữ nguyên chiều cao hàng, không kéo giãn để lấp chỗ trống. */
  fixed?: boolean;
  /** Phần bên trái nút lật trang. */
  extra?: ReactNode;
}

/**
 * Lưới tự đo chỗ trống của khung cha rồi chia trang, lật bằng vuốt ngang hoặc nút. Khung cha
 * phải là cột flex có chiều cao xác định.
 */
export function PagedGrid<T>({
  label,
  list,
  cols: least,
  cell,
  row,
  render,
  start = 0,
  fixed = false,
  extra,
}: PagedGridProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const [{ rows, high, cols }, setSize] = useState({ rows: 1, high: row, cols: least });
  const [turned, setTurned] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const cols = cell ? gridCols(el.clientWidth, cell, least) : least;
      // Ô vuông cao bằng bề ngang thật, tính thiếu là hàng cuối bị cắt.
      const side = fixed ? squareRow(el.clientWidth, cols) : row;
      setSize({ ...gridRows(el.clientHeight, Math.max(row, side)), cols });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [row, cell, least, fixed]);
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
        onTouchStart={(e) => {
          const t = e.touches[0];
          from.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          if (!from.current || !t) return;
          const dx = t.clientX - from.current.x;
          // Vuốt ngang rõ ràng mới lật, để không tranh với cuộn dọc.
          if (Math.abs(dx) < 40 || Math.abs(dx) < 2 * Math.abs(t.clientY - from.current.y)) return;
          setTurned(Math.max(0, Math.min(pages - 1, page + (dx < 0 ? 1 : -1))));
        }}
      >
        <div
          className={`grid gap-1.5 ${fixed ? "pr-1" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridAutoRows: fixed ? "auto" : high,
          }}
        >
          {list.slice(page * per, (page + 1) * per).map(render)}
        </div>
      </div>
      {pages > 1 || extra ? (
        <div className="flex min-h-12 shrink-0 items-center gap-1.5">
          {extra}
          {pages > 1 ? (
            <span
              className={`${extra ? "ml-auto" : "mx-auto [@media(max-height:700px)]:w-full"} flex items-center gap-2.5`}
            >
              <Arrow
                dir={-1}
                // Máy thấp: hai mũi tên dạt hai mép, chừa giữa cho nút Vào trận nhô lên.
                className={extra ? "" : "[@media(max-height:700px)]:mr-auto"}
                label="Trang trước"
                disabled={page === 0}
                onClick={() => setTurned(page - 1)}
              />
              {pages <= 6 ? (
                <span role="img" aria-label={`Trang ${page + 1}/${pages}`} className="flex gap-1.5">
                  {Array.from({ length: pages }, (_, i) => (
                    <span key={i} className={`h-2 ${i === page ? "w-5 bg-gold" : "w-2 bg-line"}`} />
                  ))}
                </span>
              ) : (
                <span className="min-w-11 text-center text-lg">
                  {page + 1}/{pages}
                </span>
              )}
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
