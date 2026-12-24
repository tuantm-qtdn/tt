import {
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NODE, nodeCenter, type TreeNode, treeBounds, zoomAt } from "./tree-layout.ts";

const isActive = (n: TreeNode | undefined) => Boolean(n && (n.active ?? n.state === "owned"));

const COLORS: Record<TreeNode["state"], string> = {
  owned: "var(--color-gold)",
  open: "var(--color-jade)",
  ready: "var(--color-line)",
  locked: "var(--color-line)",
};

interface Props {
  nodes: readonly TreeNode[];
  /** Nút đặt vào giữa khi mở màn. */
  focusId?: string | undefined;
  selectedId?: string | null;
  onSelect: (id: string) => void;
  renderIcon?: (n: TreeNode) => ReactNode;
  /** Chiều cao khung, mặc định 60% màn. */
  className?: string;
}

/**
 * Cây kéo bằng một ngón, chụm hai ngón hoặc nút +/− để phóng to (dùng được một tay).
 * Nút là <button> nên chạm, Tab và Enter đều chọn được.
 */
export function TreeView({
  nodes,
  focusId,
  selectedId,
  onSelect,
  renderIcon,
  className = "h-[60vh]",
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const b = useMemo(() => treeBounds(nodes), [nodes]);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  useLayoutEffect(() => {
    const el = box.current;
    const focus = nodes.find((n) => n.id === focusId) ?? nodes[0];
    if (!el || !focus) return;
    const { cx, cy } = nodeCenter(focus, b);
    setView({ scale: 1, x: el.clientWidth / 2 - cx, y: Math.min(12, el.clientHeight / 3 - cy) });
    // Chỉ căn giữa khi đổi cây (không theo từng lần nút đổi trạng thái).
  }, [focusId, b.width, b.height]);

  const down = (e: PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) moved.current = 0;
  };
  const move = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const pts = [...pointers.current.values()];
    if (pointers.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (pointers.current.size === 2) {
      const other = pts.find((p) => p !== prev);
      const rect = box.current?.getBoundingClientRect();
      if (other && rect) {
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        moved.current += 100;
        if (before > 0)
          setView((v) =>
            zoomAt(
              v,
              after / before,
              (e.clientX + other.x) / 2 - rect.left,
              (e.clientY + other.y) / 2 - rect.top,
            ),
          );
      }
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
  };
  const zoomButton = (factor: number) => {
    const el = box.current;
    if (el) setView((v) => zoomAt(v, factor, el.clientWidth / 2, el.clientHeight / 2));
  };

  const pos = new Map(nodes.map((n) => [n.id, nodeCenter(n, b)]));
  const byId = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className={`flex min-h-64 gap-2 ${className}`}>
      <div
        ref={box}
        className="px-frame relative min-w-0 flex-1 touch-none overflow-hidden bg-panel-2 select-none"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
        onWheel={(e) => {
          const rect = box.current?.getBoundingClientRect();
          if (rect)
            setView((v) =>
              zoomAt(v, e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rect.left, e.clientY - rect.top),
            );
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: b.width,
            height: b.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <svg width={b.width} height={b.height} className="absolute inset-0" aria-hidden>
            {nodes.flatMap((n) =>
              n.requires.map((r) => {
                const a = pos.get(r);
                const c = pos.get(n.id);
                if (!a || !c) return null;
                const lit = isActive(byId.get(r)) && isActive(n);
                return (
                  <line
                    key={`${r}-${n.id}`}
                    x1={a.cx}
                    y1={a.cy}
                    x2={c.cx}
                    y2={c.cy}
                    stroke={lit ? "var(--color-qi)" : "var(--color-line)"}
                    strokeWidth={lit ? 4 : 2}
                    strokeDasharray={lit ? undefined : "4 4"}
                  />
                );
              }),
            )}
          </svg>
          {nodes.map((n) => {
            const c = pos.get(n.id);
            if (!c) return null;
            const sel = n.id === selectedId;
            return (
              <button
                key={n.id}
                type="button"
                aria-label={`${n.label}${n.badge ? `, ${n.badge}` : ""}${
                  n.state === "owned"
                    ? ", đã mở"
                    : n.state === "locked"
                      ? ", chưa mở nút trước"
                      : ""
                }`}
                aria-pressed={sel}
                onClick={() => {
                  if (moved.current < 8) onSelect(n.id);
                }}
                className={`px-frame absolute flex flex-col items-center justify-center ${
                  n.state === "locked" ? "opacity-60" : ""
                } ${sel || isActive(n) ? "bg-on" : "bg-panel"}`}
                style={{
                  left: c.cx - NODE / 2,
                  top: c.cy - NODE / 2,
                  width: NODE,
                  height: NODE,
                  ["--px-c" as string]: sel
                    ? "var(--color-text)"
                    : isActive(n)
                      ? COLORS.owned
                      : COLORS[n.state],
                }}
              >
                {renderIcon?.(n)}
                {n.badge ? (
                  <span className="absolute -bottom-5 text-base leading-none text-text">
                    {n.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex shrink-0 flex-col justify-end gap-2">
        <button
          type="button"
          aria-label="Phóng to"
          onClick={() => zoomButton(1.25)}
          className="px-btn size-11 bg-panel text-2xl"
        >
          +
        </button>
        <button
          type="button"
          aria-label="Thu nhỏ"
          onClick={() => zoomButton(0.8)}
          className="px-btn size-11 bg-panel text-2xl"
        >
          −
        </button>
      </div>
    </div>
  );
}
