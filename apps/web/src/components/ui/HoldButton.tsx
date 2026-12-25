import { type ReactNode, useEffect, useRef } from "react";

/** Giữ lâu chừng này thì bắt đầu làm liên tục. */
const HOLD = 450;
/** Nghỉ giữa hai lần, để màn kịp vẽ nút kế tiếp. */
const REST = 80;

/**
 * Nút hành động lớn: chạm thì làm một lần, giữ thì làm liên tục tới khi thả tay hoặc hết làm được.
 * `run` trả false là phải dừng. Lần sau chỉ bắt đầu khi lần trước đã xong.
 */
export function HoldButton({
  run,
  disabled,
  children,
}: {
  run: () => Promise<boolean>;
  disabled: boolean;
  children: ReactNode;
}) {
  const now = useRef({ run, disabled });
  useEffect(() => {
    now.current = { run, disabled };
  });
  const held = useRef(false);
  const looped = useRef(false);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Bắt thả tay ở cả cửa sổ: ngón tay có thể trượt khỏi nút, hoặc nút vừa đổi trạng thái.
  useEffect(() => {
    const stop = () => {
      held.current = false;
      clearTimeout(timer.current);
    };
    const events = ["pointerup", "pointercancel", "blur"] as const;
    for (const e of events) window.addEventListener(e, stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      for (const e of events) window.removeEventListener(e, stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);

  const once = async (): Promise<boolean> => {
    if (running.current || now.current.disabled) return false;
    running.current = true;
    try {
      return await now.current.run();
    } finally {
      running.current = false;
    }
  };
  const loop = async () => {
    looped.current = true;
    while (held.current && (await once())) await new Promise((r) => setTimeout(r, REST));
  };

  return (
    <button
      type="button"
      // Không dùng `disabled`: nút tắt giữa chừng sẽ nuốt mất sự kiện thả tay.
      aria-disabled={disabled}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        held.current = true;
        looped.current = false;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void loop(), HOLD);
      }}
      onPointerLeave={() => {
        held.current = false;
        clearTimeout(timer.current);
      }}
      onClick={(e) => {
        // detail 0 là bàn phím hoặc trình đọc màn hình, không có lần giữ nào trước đó.
        if (e.detail === 0 || !looped.current) void once();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className="px-btn flex min-h-13 touch-none items-center justify-center gap-2 whitespace-nowrap bg-jade px-2 pb-1 text-2xl leading-none text-jade-ink select-none [-webkit-touch-callout:none] [--px-c:var(--color-jade)] aria-disabled:opacity-50"
    >
      {children}
    </button>
  );
}
