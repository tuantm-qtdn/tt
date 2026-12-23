import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "gold";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-jade text-jade-ink [--px-c:var(--color-jade)]",
  secondary: "bg-panel text-text [--px-c:var(--color-line)]",
  gold: "bg-transparent text-gold [--px-c:var(--color-gold)]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

/** Nút cao tối thiểu 44 px (mục 2.7). */
export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`px-frame min-h-11 px-4 text-xl active:translate-y-px disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
