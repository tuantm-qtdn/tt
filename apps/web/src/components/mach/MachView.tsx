import {
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { drawArt, drawDisc, drawFlow, drawLinks, linkLines } from "./draw.ts";
import {
  BADGE_SCALE,
  boxOf,
  fitView,
  linksOf,
  type MachMap,
  type MachNode,
  NODE,
  nodeAt,
  type View,
  zoomAt,
} from "./mach-map.ts";

/** Nhìn gần một hình thì không thu nhỏ quá mức này; phần thừa kéo để xem. */
const GROUP_SCALE = 0.58;
const TAP = 8;

interface Props {
  map: MachMap;
  nodes: readonly MachNode[];
  /** Hình đang xem gần, null là xem cả sơ đồ. Đổi thì khung nhìn nhảy tới. */
  group?: number | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  renderIcon: (n: MachNode, size: number) => ReactNode;
  /** Nút vẽ hình thái cực. */
  rootId?: string;
}

/**
 * Sơ đồ nút tròn nối bằng đường cong. Kéo một ngón để di chuyển, chụm hai ngón để phóng to.
 * Nút là <button> nên Tab và Enter cũng chọn được.
 */
export function MachView({
  map,
  nodes,
  group = null,
  selectedId,
  onSelect,
  renderIcon,
  rootId,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const flow = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ x: 0, y: 0, scale: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);

  const world = useMemo(() => boxOf(map, Object.keys(map.spots), 90), [map]);
  // Khung và đường nối chỉ đổi theo sơ đồ, không theo từng lần mua nút.
  const shape = nodes.map((n) => `${n.id}<${n.requires.join()}|${n.anyOf?.join()}`).join();
  const lines = useMemo(() => linkLines(map, world, linksOf(nodes)), [map, world, shape]);
  const openedKey = nodes
    .filter((n) => n.progress > 0)
    .map((n) => n.id)
    .join();
  const opened = useMemo(() => new Set(openedKey.split(",")), [openedKey]);
  const art = useRef<{ map: MachMap; canvas: HTMLCanvasElement | null } | null>(null);

  // Kéo và phóng đặt thẳng vào style, khỏi vẽ lại mấy chục nút mỗi lần ngón tay nhích.
  const show = useCallback((v: View) => {
    view.current = v;
    const el = stage.current;
    if (!el) return;
    el.style.transform = `translate(${Math.round(v.x)}px, ${Math.round(v.y)}px) scale(${v.scale})`;
    el.toggleAttribute("data-far", v.scale < BADGE_SCALE);
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const g = group === null ? undefined : map.groups[group];
    const target = boxOf(map, g ? g.nodes : Object.keys(map.spots), 48);
    let w = el.clientWidth;
    let h = el.clientHeight;
    show(fitView(target, world, w, h, g ? GROUP_SCALE : undefined));
    // Đổi cỡ khung (xoay máy, thẻ bên dưới cao thêm) thì giữ nguyên chỗ đang xem ở giữa.
    const ro = new ResizeObserver(() => {
      const v = view.current;
      show({ ...v, x: v.x + (el.clientWidth - w) / 2, y: v.y + (el.clientHeight - h) / 2 });
      w = el.clientWidth;
      h = el.clientHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [map, world, group, show]);

  useEffect(() => {
    const g = back.current?.getContext("2d");
    if (!g) return;
    if (art.current?.map !== map) art.current = { map, canvas: drawArt(map, world) };
    drawLinks(g, art.current.canvas, lines, opened);
  }, [map, world, lines, opened]);

  useEffect(() => {
    const g = flow.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tick = 0;
    const timer = setInterval(() => {
      if (!document.hidden) drawFlow(g, lines, opened, (tick += 1));
    }, 120);
    return () => clearInterval(timer);
  }, [lines, opened]);

  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.set(e.pointerId, at(e));
    if (pointers.current.size === 1) moved.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = at(e);
    const v = view.current;
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      moved.current += TAP;
      if (before > 0) show(zoomAt(v, after / before, (p.x + other.x) / 2, (p.y + other.y) / 2));
    } else {
      moved.current += Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y);
      show({ ...v, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y });
    }
    pointers.current.set(e.pointerId, p);
  };
  const up = (e: PointerEvent) => {
    if (pointers.current.size === 1 && moved.current < TAP) {
      const p = at(e);
      const id = nodeAt(map, world, view.current, p.x, p.y);
      if (id) onSelect(id);
    }
    pointers.current.delete(e.pointerId);
  };

  const colors = useMemo(
    () => new Map(map.groups.flatMap((g) => g.nodes.map((id) => [id, g.color] as const))),
    [map],
  );

  return (
    <div
      ref={box}
      className="px-frame relative min-h-44 flex-1 touch-none overflow-hidden bg-panel-2 select-none"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onWheel={(e) => {
        const p = at(e);
        show(zoomAt(view.current, e.deltaY < 0 ? 1.1 : 1 / 1.1, p.x, p.y));
      }}
    >
      <div
        ref={stage}
        className="group absolute left-0 top-0 origin-top-left"
        style={{ width: world.w, height: world.h }}
      >
        {[back, flow].map((ref, i) => (
          <canvas
            key={i}
            ref={ref}
            aria-hidden
            width={world.w / 2}
            height={world.h / 2}
            className="absolute inset-0 size-full"
          />
        ))}
        {nodes.map((n) => {
          const spot = map.spots[n.id];
          if (!spot) return null;
          const [x, y, size = NODE] = spot;
          const dim = n.state === "locked" && n.progress === 0;
          return (
            <button
              key={n.id}
              type="button"
              aria-label={`${n.label}${n.badge ? `, ${n.badge}` : ""}${
                n.state === "owned"
                  ? ", đã xong"
                  : n.state === "locked"
                    ? ", chưa mở nút trước"
                    : ""
              }`}
              aria-pressed={n.id === selectedId}
              // Chạm do khung bắt (vùng chạm rộng hơn nút); ở đây chỉ nhận bàn phím và trình đọc.
              onClick={(e) => {
                if (e.detail === 0) onSelect(n.id);
              }}
              className="absolute grid place-items-center"
              style={{
                left: x - world.x - size / 2,
                top: y - world.y - size / 2,
                width: size,
                height: size,
              }}
            >
              <Disc
                size={size}
                state={n.state}
                progress={n.progress}
                color={colors.get(n.id) ?? "#f3c969"}
                taiji={n.id === rootId}
              />
              {n.id === rootId ? null : (
                <span className={`relative grid place-items-center ${dim ? "opacity-45" : ""}`}>
                  {renderIcon(n, size)}
                </span>
              )}
              {n.badge ? (
                <span
                  className={`absolute top-[calc(100%-4px)] bg-panel-2 px-0.5 text-lg leading-none group-data-far:hidden ${dim ? "text-muted" : "text-text"}`}
                >
                  {n.badge}
                </span>
              ) : null}
              {n.id === selectedId ? <span aria-hidden className="mach-chon" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Disc({
  size,
  state,
  progress,
  color,
  taiji,
}: Pick<MachNode, "state" | "progress"> & { size: number; color: string; taiji: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) drawDisc(ref.current, size, { state, progress }, color, taiji);
  }, [size, state, progress, color, taiji]);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />;
}

const KEYS = {
  lit: ["đã thông", "bg-qi h-1 w-5"],
  next: ["mở được", "bg-jade h-[3px] w-5"],
  any: [
    "đường tắt",
    "h-1 w-5 bg-[repeating-linear-gradient(90deg,var(--color-gold)_0_4px,transparent_4px_8px)]",
  ],
  all: ["cần đủ", "size-3 border-4 border-muted"],
} as const;

/** Chú thích các kiểu đường nối. */
export function MachLegend({ shortcuts = false }: { shortcuts?: boolean }) {
  return (
    <div className="flex justify-between px-1 text-base leading-none text-muted">
      {Object.entries(KEYS)
        .filter(([k]) => shortcuts || k !== "any")
        .map(([k, [text, mark]]) => (
          <span key={k} className="flex items-center gap-1.5 whitespace-nowrap">
            <span aria-hidden className={mark} />
            {text}
          </span>
        ))}
    </div>
  );
}
