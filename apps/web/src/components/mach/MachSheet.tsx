import type { ReactNode } from "react";
import { Button } from "../ui/Button.tsx";
import { HoldButton } from "../ui/HoldButton.tsx";

/** Nút nổi trên sơ đồ. */
export const MachChip = ({
  label,
  onClick,
  disabled,
  children,
}: {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="px-btn pointer-events-auto flex h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap bg-panel px-2.5 text-lg leading-none disabled:text-muted"
  >
    {children}
  </button>
);

/** Hàng nút nổi ở mép trên sơ đồ; khoảng trống giữa các nút vẫn chạm được vào sơ đồ. */
export const MachBar = ({ children }: { children: ReactNode }) => (
  <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-2 p-2">
    {children}
  </div>
);

export interface MachSheetProps {
  icon: ReactNode;
  name: string;
  side: ReactNode;
  effect: ReactNode;
  /** Kết quả vừa làm, hoặc lý do chưa làm được. */
  note: string;
  /** Tới nút mở được kế tiếp; null là không còn nút nào khác. */
  onNext: (() => void) | null;
  /** Nút còn khóa: chữ và việc đưa tới nút phải mở trước, thay cho nút hành động. */
  unlock: { text: string; go: () => void } | null;
  run: () => Promise<boolean>;
  disabled: boolean;
  action: ReactNode;
}

/** Bảng ở đáy màn cho nút đang chọn, vừa tầm ngón cái; dùng chung cho Kinh mạch và Linh mạch. */
export function MachSheet(p: MachSheetProps) {
  const small = "min-h-15 px-1! text-lg! leading-none";
  return (
    <section
      aria-label={p.name}
      className="relative flex min-h-[196px] shrink-0 flex-col gap-2 bg-panel p-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-3px_var(--color-gold)] ngang:flex-1 ngang:shadow-none"
    >
      <div className="flex items-center gap-3">
        <span className="px-inset grid size-14 shrink-0 place-items-center">{p.icon}</span>
        <div className="min-w-0 flex-1 text-lg leading-tight">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 truncate text-2xl font-normal leading-none text-gold">{p.name}</h2>
            <span className="shrink-0 text-muted">{p.side}</span>
          </div>
          <p className="m-0 mt-1">{p.effect}</p>
        </div>
      </div>
      <p role="status" className="m-0 mt-auto text-base leading-tight text-muted">
        {p.note}
      </p>
      <div className="grid grid-cols-[1fr_1.9fr] gap-2">
        <Button className={small} disabled={!p.onNext} onClick={() => p.onNext?.()}>
          Điểm kế tiếp
        </Button>
        {p.unlock ? (
          <Button className={small} onClick={p.unlock.go}>
            {p.unlock.text}
          </Button>
        ) : (
          <HoldButton run={p.run} disabled={p.disabled}>
            {p.action}
          </HoldButton>
        )}
      </div>
    </section>
  );
}
