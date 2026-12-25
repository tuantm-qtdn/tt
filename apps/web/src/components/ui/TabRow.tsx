import type { ReactNode } from "react";

/** Nhãn đỏ ở góc nút, báo có việc đang chờ. */
export const Badge = ({ children }: { children: ReactNode }) => (
  <span
    aria-hidden
    className="absolute -right-1 -top-1 min-w-5 bg-cinnabar px-1 text-center text-base leading-5 text-[#fff4d6]"
  >
    {children}
  </span>
);

export interface TabRowProps<T extends string> {
  label: string;
  tabs: readonly { id: T; name: string; waiting?: number }[];
  value: T;
  onChange: (id: T) => void;
}

/** Hàng thẻ chia một màn dài thành nhiều phần, chia đều bề ngang. */
export function TabRow<T extends string>({ label, tabs, value, onChange }: TabRowProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-1.5">
      {tabs.map(({ id, name, waiting = 0 }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          aria-label={waiting > 0 ? `${name}, ${waiting} việc đang chờ` : name}
          onClick={() => onChange(id)}
          className={`px-frame relative h-11 min-w-0 flex-1 whitespace-nowrap text-lg leading-none ${
            id === value ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel text-text"
          }`}
        >
          {name}
          {waiting > 0 ? <Badge>{waiting}</Badge> : null}
        </button>
      ))}
    </div>
  );
}
