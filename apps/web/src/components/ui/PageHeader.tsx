import type { ReactNode } from "react";
import { Link } from "react-router";

/** Đầu trang của màn phụ: nút quay lại 44×44 luôn ở góc trái, tên màn, rồi phần riêng của màn. */
export function PageHeader({
  title,
  to = "/",
  backLabel = "Quay lại Động phủ",
  children,
}: {
  title: string;
  to?: string;
  backLabel?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-2.5">
      <Link
        to={to}
        aria-label={backLabel}
        className="px-btn grid size-11 shrink-0 place-items-center bg-panel pb-1 text-3xl leading-none text-text no-underline"
      >
        ‹
      </Link>
      <h1 className="m-0 min-w-0 flex-1 text-3xl leading-none text-gold">{title}</h1>
      {children}
    </header>
  );
}
