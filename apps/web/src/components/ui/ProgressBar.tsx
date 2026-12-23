export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  label: string;
  color?: string;
}

/** Thanh tiến độ chia ô 4 px để trông như pixel. */
export function ProgressBar({ value, label, color = "var(--color-jade)" }: ProgressBarProps) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="px-frame h-3 bg-panel-2"
    >
      <div
        className="h-full"
        style={{
          width: `${pct}%`,
          backgroundColor: color,
          backgroundImage:
            "repeating-linear-gradient(90deg, transparent 0 6px, rgba(0,0,0,.25) 6px 8px)",
        }}
      />
    </div>
  );
}
