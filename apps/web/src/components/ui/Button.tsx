import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Màu nói công dụng: đỏ (`battle`) chỉ để vào trận, mỗi màn một nút; vàng tốn tài nguyên và luôn ghi
 * giá; ngọc là nhận, mặc, đồng ý; đá là phụ; `danger` là việc không lấy lại được.
 */
type Variant = "primary" | "secondary" | "gold" | "battle" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-jade text-jade-ink [--px-c:#8ae6c4]",
  secondary: "bg-panel text-text [--px-c:var(--color-line)]",
  gold: "bg-gold text-[#2b1d05] [--px-c:#fbe3a4]",
  battle: "bg-cinnabar text-[#fff4d6] [--px-c:var(--color-gold)]",
  danger: "bg-[#2a1a1f] text-[#ff8f85] [--px-c:#a33a30]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Dòng nhỏ dưới chữ: giá phải trả, giới sắp vào, hoặc lý do nút đang tắt. */
  sub?: ReactNode;
}

/** Nút cao tối thiểu 44 px (mục 2.7), có gờ dưới để trông bấm được. */
export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  sub,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`px-btn min-h-11 px-4 pb-1 text-xl disabled:bg-[#1b2230] disabled:text-[#8b95aa] disabled:[--px-c:#333e54] ${sub ? "leading-none" : ""} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
      {sub ? <span className="mt-0.5 block text-base leading-none opacity-90">{sub}</span> : null}
    </button>
  );
}
