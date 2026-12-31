import { SPLIT } from "./Screen.tsx";
import type { ReactNode } from "react";
import { shortNumber } from "../../app/short-number.ts";
import { Modal } from "./Modal.tsx";
import { SmallIcon } from "./SheetIcon.tsx";

/** Tiêu đề mục: nút thoi vàng, tên, vạch kẻ, rồi phần phụ bên phải. */
export const Section = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="flex min-h-6 shrink-0 items-center gap-2">
    <span aria-hidden className="size-2 shrink-0 rotate-45 bg-gold" />
    <h2 className="m-0 whitespace-nowrap text-lg font-normal leading-none text-gold">{title}</h2>
    <span aria-hidden className="h-0.5 min-w-2 flex-1 bg-[#36425a]" />
    {children}
  </div>
);

/** Một dòng tên và giá trị. */
export const Kv = ({ name, children }: { name: ReactNode; children: ReactNode }) => (
  <p className="m-0 flex justify-between gap-2.5 text-base leading-[1.3]">
    <span className="text-muted">{name}</span>
    <span className="text-right">{children}</span>
  </p>
);

/** Giá của một lệnh: hình tiền kèm số gọn, đỏ khi không đủ. */
export const Price = ({
  cost,
  have,
}: {
  cost: Readonly<Record<string, number>>;
  have?: Readonly<Record<string, number>> | undefined;
}) => (
  <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap">
    {Object.entries(cost)
      .filter(([, n]) => n > 0)
      .map(([code, n]) => (
        <span
          key={code}
          className={`inline-flex items-center gap-0.5 ${have && (have[code] ?? 0) < n ? "text-[#a3271a]" : ""}`}
        >
          <SmallIcon icon={code} label={PRICE_NAME[code] ?? code} />
          {shortNumber(n)}
        </span>
      ))}
  </span>
);
const PRICE_NAME: Readonly<Record<string, string>> = {
  "linh-thach": "linh thạch",
  "tinh-thiet": "tinh thiết",
  "ngo-dao": "Ngộ đạo",
  "thap-an": "Tháp ấn",
};

/** Màn phụ: nội dung cuộn khi dài, nút chính ghim ở đáy. */
export const SubScreen = ({
  children,
  footer,
  className = "",
  split = false,
  narrow = false,
}: {
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Màn ngang chia hai cột, khung mang `STAGE` ra cột trái (Screen.tsx). */
  split?: boolean;
  /** Màn toàn chữ: trên iPad giữ cột giữa vừa tầm đọc. */
  narrow?: boolean;
}) => (
  <div
    className={`-mb-[var(--day)] flex h-[calc(100%+var(--day))] flex-col ${split ? SPLIT : ""} ${narrow ? "mx-auto max-w-[720px]" : ""}`}
  >
    <div
      className={`flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-2.5 pt-3 ${footer ? "" : "pb-[var(--day)]"} ${className}`}
    >
      {children}
    </div>
    {footer ? <Foot center={!split}>{footer}</Foot> : null}
  </div>
);

/** Dải đáy màn phụ, nơi nút chính luôn nằm. `center` giữ nút ở cột giữa trên iPad. */
export const Foot = ({ children, center = false }: { children: ReactNode; center?: boolean }) => (
  <div
    className={`flex shrink-0 flex-col gap-2 bg-bar px-2.5 ${center ? "pad:px-[max(10px,calc(50%-320px))]" : ""} pb-[max(16px,env(safe-area-inset-bottom))] pt-2 shadow-[inset_0_2px_var(--color-line)]`}
  >
    {children}
  </div>
);

/** Chọn số lượng: −, số, +, và nút lấy hết. */
export function Stepper({
  label,
  value,
  max,
  onChange,
  unit = "",
  all = "Hết",
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
  unit?: string;
  all?: string;
}) {
  const b = "px-btn h-12 shrink-0 bg-panel pb-1 disabled:opacity-35";
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Bớt"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
        className={`${b} w-12 text-3xl leading-none`}
      >
        −
      </button>
      <output className="min-w-0 flex-1 whitespace-nowrap text-center text-3xl leading-none text-gold">
        {value}
        {unit}
      </output>
      <button
        type="button"
        aria-label="Thêm"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={`${b} w-12 text-3xl leading-none`}
      >
        +
      </button>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(max)}
        className={`${b} px-3 text-xl leading-none`}
      >
        {all}
      </button>
    </div>
  );
}

/** Tiêu đề lớn của màn thưởng và màn kết quả. */
export const Ribbon = ({
  children,
  sub,
  color = "var(--color-gold)",
}: {
  children: ReactNode;
  sub?: ReactNode;
  color?: string;
}) => (
  <div className="flex shrink-0 flex-col items-center gap-1.5 text-center">
    <div className="flex w-full items-center gap-2.5" style={{ color }}>
      <span aria-hidden className="h-[3px] flex-1 bg-current" />
      <span aria-hidden className="size-3 rotate-45 bg-current" />
      <h1 className="m-0 text-[40px] font-normal leading-none [text-shadow:3px_3px_0_#000]">
        {children}
      </h1>
      <span aria-hidden className="size-3 rotate-45 bg-current" />
      <span aria-hidden className="h-[3px] flex-1 bg-current" />
    </div>
    {sub ? <p className="m-0 text-lg leading-tight text-muted">{sub}</p> : null}
  </div>
);

/** Hỏi lại trước việc không lấy lại được: nút an toàn ở bên phải và to hơn. */
export function Confirm({
  open,
  title,
  children,
  yes,
  no = "Giữ lại",
  busy = false,
  onYes,
  onNo,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  yes: string;
  no?: string;
  busy?: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      center
      danger
      onClose={onNo}
      footer={
        <div className="grid grid-cols-[1fr_1.3fr] gap-2">
          <ConfirmButton danger busy={busy} onClick={onYes}>
            {yes}
          </ConfirmButton>
          <ConfirmButton onClick={onNo}>{no}</ConfirmButton>
        </div>
      }
    >
      <div className="flex flex-col gap-2 text-center text-lg leading-snug">{children}</div>
    </Modal>
  );
}
const ConfirmButton = (p: {
  danger?: boolean;
  busy?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    disabled={p.busy}
    onClick={p.onClick}
    className={`px-btn min-h-13 px-2 pb-1 text-xl leading-none disabled:opacity-50 ${
      p.danger ? "bg-[#2a1a1f] text-[#ff8f85] [--px-c:#a33a30]" : "bg-panel"
    }`}
  >
    {p.children}
  </button>
);
