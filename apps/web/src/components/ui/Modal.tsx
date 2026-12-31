import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { PixelIcon } from "./PixelIcon.tsx";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Nút chính, ghim ở chân bảng nên không phải cuộn mới thấy. */
  footer?: ReactNode;
  /** Hộp giữa màn, chỉ dùng để hỏi lại hoặc báo một việc. */
  center?: boolean;
  /** Viền đỏ cho việc không lấy lại được. */
  danger?: boolean;
}

/** Bảng trượt từ đáy màn, vừa tầm ngón cái; trên iPad thì nằm giữa màn. <dialog> gốc: có bẫy focus, phím Esc và nền mờ sẵn. */
export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  center = false,
  danger = false,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={(e) => {
        // React cho sự kiện đóng nổi lên, nên bảng con (ô chọn) đóng thì bảng này phải bỏ qua.
        if (e.target === ref.current) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`flex-col overflow-hidden border-0 bg-panel p-0 text-text backdrop:bg-[#05080ebd] open:flex ${
        center
          ? `m-auto max-h-[88dvh] w-[calc(100%-40px)] max-w-[390px] ${danger ? "shadow-[0_0_0_2px_#a33a30,0_0_0_5px_#0a0d14,0_0_0_7px_var(--color-line)]" : "shadow-[0_0_0_2px_var(--color-gold),0_0_0_5px_#0a0d14,0_0_0_7px_var(--color-line)]"}`
          : "mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-none shadow-[0_-3px_var(--color-gold)] min-[500px]:max-w-[430px] pad:m-auto pad:max-h-[84dvh] pad:max-w-[560px] pad:shadow-[0_0_0_2px_var(--color-gold),0_0_0_5px_#0a0d14,0_0_0_7px_var(--color-line)]"
      }`}
    >
      <div className="flex min-h-13 shrink-0 items-center gap-2 bg-on py-1 pl-3.5 pr-1.5 shadow-[inset_0_-2px_var(--color-gold)]">
        <h2 className="m-0 min-w-0 flex-1 text-2xl font-normal leading-none text-gold">{title}</h2>
        {center ? null : (
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="px-btn grid h-10 w-11 shrink-0 place-items-center bg-panel"
          >
            <PixelIcon name="close" size={20} />
          </button>
        )}
      </div>
      <div
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 ${footer || center ? "" : "pb-[max(20px,env(safe-area-inset-bottom))]"}`}
      >
        {children}
      </div>
      {footer ? (
        <div
          className={`flex shrink-0 flex-col gap-2 px-2.5 ${
            center
              ? "pb-3"
              : "bg-bar pb-[max(16px,env(safe-area-inset-bottom))] pt-2.5 shadow-[inset_0_2px_var(--color-line)]"
          }`}
        >
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}

/** Màn phủ kín cho khoảnh khắc lớn: kết quả độ kiếp, mở rương, nhận thưởng. Nút nằm ở đáy. */
export function FullModal({
  open,
  title,
  onClose,
  children,
  footer,
  style,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  style?: CSSProperties | undefined;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-0 bg-ink p-0 text-text open:flex min-[500px]:max-w-[430px] pad:m-auto pad:h-[min(860px,92dvh)] pad:max-w-[600px] pad:shadow-[0_0_0_2px_var(--color-gold),0_0_0_5px_#0a0d14,0_0_0_7px_var(--color-line)]"
      style={style}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 pb-3 pt-[calc(var(--mep-tren)+36px)]">
        {children}
      </div>
      <div className="flex shrink-0 flex-col gap-2 px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-2">
        {footer}
      </div>
    </dialog>
  );
}
