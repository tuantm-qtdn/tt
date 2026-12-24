import { type ReactNode, useState } from "react";
import { Modal } from "./Modal.tsx";
import { PixelIcon } from "./PixelIcon.tsx";

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  /** Chữ phụ ở bên phải dòng, ví dụ số lượng đang có. */
  readonly hint?: string;
  readonly color?: string;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
  /** Các mục liền nhau cùng nhóm nằm dưới một tiêu đề. */
  readonly group?: string;
}

export interface SelectProps<T extends string> {
  /** Tên cho trình đọc màn hình, cũng là tiêu đề bảng chọn. */
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Chữ hiện khi `value` không khớp mục nào. */
  placeholder?: string;
  className?: string;
}

/** Ô chọn của game, thay cho <select>: bảng của máy (iOS, Android) lạc với giao diện pixel. */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Chưa có",
  className = "",
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <button
        type="button"
        aria-label={`${label}: ${current?.label ?? placeholder}`}
        aria-haspopup="dialog"
        disabled={options.length === 0}
        onClick={() => setOpen(true)}
        className={`px-frame flex min-h-11 min-w-0 items-center justify-between gap-1.5 bg-panel-2 px-2 text-left text-lg leading-none text-text disabled:opacity-50 ${className}`}
      >
        <span className="min-w-0 truncate py-1" style={{ color: current?.color }}>
          {current?.label ?? placeholder}
        </span>
        <span className="text-muted">
          <PixelIcon name="down" size={16} />
        </span>
      </button>
      <Modal open={open} title={label} onClose={() => setOpen(false)}>
        {open ? (
          <div className="flex flex-col gap-1.5">
            {options.map((o, i) => (
              <div key={o.value} className="contents">
                {o.group && o.group !== options[i - 1]?.group ? (
                  <h3 className="m-0 mt-2 text-lg font-normal leading-none text-muted">
                    {o.group}
                  </h3>
                ) : null}
                <button
                  type="button"
                  aria-pressed={o.value === value}
                  disabled={o.disabled}
                  ref={o.value === value ? scrollHere : undefined}
                  onClick={() => {
                    setOpen(false);
                    if (o.value !== value) onChange(o.value);
                  }}
                  className={`px-frame flex min-h-12 w-full items-center gap-2 px-2 py-1 text-left text-xl leading-tight text-text disabled:opacity-50 ${o.value === value ? "bg-panel-2" : "bg-panel"}`}
                  style={{
                    ["--px-c" as string]: o.value === value ? "var(--color-gold)" : undefined,
                  }}
                >
                  {o.icon}
                  <span className="min-w-0 flex-1" style={{ color: o.color }}>
                    {o.label}
                  </span>
                  {o.hint ? <span className="text-lg text-muted">{o.hint}</span> : null}
                  <span className="w-5 text-gold">
                    {o.value === value ? <PixelIcon name="check" size={20} /> : null}
                  </span>
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

/** Danh sách dài thì mở ra thấy ngay mục đang chọn. */
const scrollHere = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: "center" });
