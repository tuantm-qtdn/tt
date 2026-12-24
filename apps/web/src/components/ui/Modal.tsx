import { useEffect, useRef, type ReactNode } from "react";
import { PixelIcon } from "./PixelIcon.tsx";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bảng trượt từ đáy màn, vừa tầm ngón cái. <dialog> gốc: có bẫy focus, phím Esc và nền mờ sẵn. */
export function Modal({ open, title, onClose, children }: ModalProps) {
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
      className="mx-auto mb-0 mt-auto max-h-[88dvh] w-full max-w-none min-[500px]:max-w-[430px] overflow-y-auto border-0 bg-panel p-0 text-text shadow-[0_-3px_var(--color-gold)] backdrop:bg-black/70"
    >
      <div className="p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="m-0 min-w-0 text-[28px] leading-none text-gold">{title}</h2>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="px-btn grid size-11 shrink-0 place-items-center bg-panel"
          >
            <PixelIcon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
