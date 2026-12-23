import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./Button.tsx";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Dùng <dialog> gốc: có bẫy focus, phím Esc và nền mờ sẵn. */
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
      onClose={onClose}
      className="px-frame m-auto w-[min(360px,90vw)] bg-panel p-4 text-text backdrop:bg-black/70"
    >
      <h2 className="m-0 mb-3 text-2xl text-gold">{title}</h2>
      <div className="mb-4">{children}</div>
      <Button onClick={onClose} className="w-full">
        Đóng
      </Button>
    </dialog>
  );
}
