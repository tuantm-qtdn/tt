export interface SegmentedProps<T extends string> {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}

/** Hàng tab chia đều, tab đang chọn viền vàng. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1.5">
      {options.map(([id, name]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`px-frame min-h-11 min-w-0 flex-1 whitespace-nowrap text-xl ${
            value === id ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel text-text"
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
