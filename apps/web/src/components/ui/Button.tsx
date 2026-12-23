import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "gold" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-jade text-jade-ink [--px-c:var(--color-jade)]",
  secondary: "bg-panel text-text [--px-c:var(--color-line)]",
  gold: "bg-gold text-[#2b1d05] [--px-c:var(--color-gold)]",
  danger: "bg-cinnabar text-[#fff4d6] [--px-c:var(--color-gold)]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

/** Nút cao tối thiểu 44 px (mục 2.7), có gờ dưới để trông bấm được. */
export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`px-btn min-h-11 px-4 pb-1 text-xl disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
