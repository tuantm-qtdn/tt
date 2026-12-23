import type { HTMLAttributes } from "react";

export function Card({ className = "", ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={`px-frame bg-panel p-3 ${className}`} {...rest} />;
}
