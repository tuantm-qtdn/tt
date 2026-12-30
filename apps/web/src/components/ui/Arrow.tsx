/** Nút ‹ hoặc › 44 px để chuyển mục, chuyển trang mà không phải vuốt. */
export function Arrow({
  dir,
  label,
  onClick,
  disabled = false,
  className = "",
}: {
  dir: -1 | 1;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`px-btn grid size-11 shrink-0 place-items-center bg-panel pb-1 text-3xl leading-none disabled:opacity-35 ${className}`}
    >
      {dir < 0 ? "‹" : "›"}
    </button>
  );
}

/** Phần tử đứng cách `value` một đoạn `step`, hết danh sách thì vòng lại. */
export function around<T>(list: readonly T[], value: T, step: number): T {
  const i = list.indexOf(value) + step;
  return list[(i + list.length) % list.length] ?? value;
}
