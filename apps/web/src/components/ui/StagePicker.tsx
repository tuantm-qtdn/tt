import { type CombatElement, elementInfo } from "@tt/shared";
import { type ReactNode, useState } from "react";
import { groundTexture } from "../../game/sprite-manifest.ts";
import { assetUrl } from "../../asset.ts";
import { Arrow } from "./Arrow.tsx";
import { Weather, ZONE_WEATHER } from "./Fx.tsx";
import { Modal } from "./Modal.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { STAGE } from "./Screen.tsx";
import { BossIcon, SmallIcon } from "./SheetIcon.tsx";

export interface Stage {
  /** Mã giới, cũng là khóa ảnh nền. */
  readonly zoneId: string;
  readonly boss: string;
  readonly element: CombatElement;
  readonly name: string;
  readonly done: boolean;
  /** Lý do chưa vào được; null là vào được. */
  readonly locked: string | null;
}

export interface StagePickerProps {
  label: string;
  stages: readonly Stage[];
  value: string;
  onChange: (zoneId: string) => void;
  /** Nhãn góc trái: bậc, tầng cao nhất. */
  tag: ReactNode;
  /** Chữ trên nút mở lưới, ví dụ "15 giới". */
  allLabel: string;
  /** Chi tiết trong bảng của nút "i". */
  info: ReactNode;
  /** Một dòng ngắn dưới tên. */
  children?: ReactNode;
}

const ground = (zoneId: string) => `url(${assetUrl(`sprites/${groundTexture(zoneId)}.webp`)})`;

/** Thẻ lớn có nền và boss thật của giới, lấp hết chỗ trống còn lại của màn. */
export function StageCard(props: {
  zoneId: string;
  boss: string;
  name: string;
  locked: boolean;
  tag: ReactNode;
  actions?: ReactNode;
  prev?: ReactNode;
  next?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      aria-label={props.name}
      className={`px-frame relative flex min-h-[210px] flex-1 flex-col justify-between overflow-hidden [--px-c:var(--color-gold)] ${STAGE}`}
      style={{
        backgroundImage: `linear-gradient(#0a0d1426 45%, #0a0d14e0 76%), ${ground(props.zoneId)}`,
        imageRendering: "pixelated",
      }}
    >
      <Weather name={ZONE_WEATHER[props.zoneId] ?? "clouds"} />
      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-2">
        <span className="bg-ink/75 px-2 py-1 text-lg leading-none">{props.tag}</span>
        <span className="flex gap-1.5">{props.actions}</span>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-between px-2 pt-10">
        {props.prev ?? <span />}
        <span
          className={`[@media(max-height:700px)]:scale-[.667] pad:scale-150! ${props.locked ? "brightness-[.35] grayscale" : ""}`}
        >
          <BossIcon boss={props.boss} zoom={4} />
        </span>
        {props.next ?? <span />}
      </div>
      <div className="relative bg-[linear-gradient(transparent,#0a0d14e6_35%)] p-2 pt-5 text-center leading-none [text-shadow:1px_1px_0_#000]">
        <h2 className="m-0 text-[32px] font-normal leading-none text-gold [text-shadow:2px_2px_0_#000]">
          {props.name}
        </h2>
        <div className="mt-1.5 text-lg leading-none">{props.children}</div>
      </div>
    </section>
  );
}

/** Chọn giới: thẻ lớn của giới đang chọn, ‹ › sang giới bên cạnh, nút mở lưới mọi giới. */
export function StagePicker({
  label,
  stages,
  value,
  onChange,
  tag,
  allLabel,
  info,
  children,
}: StagePickerProps) {
  const [panel, setPanel] = useState<"all" | "info" | null>(null);
  const at = Math.max(
    0,
    stages.findIndex((s) => s.zoneId === value),
  );
  const cur = stages[at];
  if (!cur) return null;
  const nextLocked = stages.find((s) => s.locked);
  const go = (step: number) => {
    const to = stages[at + step];
    if (to) onChange(to.zoneId);
  };
  return (
    <>
      <StageCard
        zoneId={cur.zoneId}
        boss={cur.boss}
        name={cur.name}
        locked={cur.locked !== null}
        tag={tag}
        actions={
          <>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Chi tiết ${cur.name}`}
              onClick={() => setPanel("info")}
              className="px-btn h-11 whitespace-nowrap bg-panel px-2.5 text-lg leading-none ngang:hidden"
            >
              Chi tiết
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setPanel("all")}
              className="px-btn h-11 whitespace-nowrap bg-panel px-2 text-lg leading-none"
            >
              {allLabel}
            </button>
          </>
        }
        prev={<Arrow dir={-1} label="Trước" disabled={at === 0} onClick={() => go(-1)} />}
        next={
          <Arrow dir={1} label="Sau" disabled={at === stages.length - 1} onClick={() => go(1)} />
        }
      >
        {cur.locked ? (
          <span className="flex items-center justify-center gap-1.5 text-gold">
            <PixelIcon name="lock" size={16} /> {cur.locked}
          </span>
        ) : (
          children
        )}
      </StageCard>
      {/* Cột phải của màn ngang còn chỗ nên ghi thẳng chi tiết ra, khỏi bấm nút. */}
      <section
        aria-label={`Chi tiết ${cur.name}`}
        className="px-inset hidden min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5 text-lg leading-tight ngang:flex"
      >
        {info}
      </section>
      <Modal
        open={panel !== null}
        title={panel === "all" ? label : cur.name}
        onClose={() => setPanel(null)}
      >
        {panel === "all" ? (
          <div className="flex flex-col gap-2.5">
            <div
              role="group"
              aria-label={label}
              className="grid grid-cols-4 gap-1.5 pad:grid-cols-5"
            >
              {stages.map((s) => (
                <button
                  key={s.zoneId}
                  type="button"
                  aria-label={`${s.name}, hệ ${elementInfo(s.element)?.name}${s.locked ? `, ${s.locked}` : s.done ? ", đã phá đảo" : ""}`}
                  aria-pressed={s.zoneId === cur.zoneId}
                  onClick={() => {
                    onChange(s.zoneId);
                    setPanel(null);
                  }}
                  className={`px-btn relative flex min-h-[86px] min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 pb-1 leading-none ${
                    s.zoneId === cur.zoneId ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
                  }`}
                >
                  <span className={s.locked ? "brightness-[.3] grayscale" : ""}>
                    <BossIcon boss={s.boss} zoom={1.5} />
                  </span>
                  <span
                    className={`text-base leading-none tracking-[-0.3px] ${s.locked ? "text-muted" : s.zoneId === cur.zoneId ? "text-gold" : ""}`}
                  >
                    {s.name}
                  </span>
                  <span className="absolute left-0.5 top-0.5 grid">
                    <SmallIcon icon={`he-${s.element}`} />
                  </span>
                  {s.locked ? (
                    <span className="absolute right-1 top-1 text-muted">
                      <PixelIcon name="lock" size={12} />
                    </span>
                  ) : s.done ? (
                    <span className="absolute right-0 top-0 bg-jade p-0.5 text-jade-ink">
                      <PixelIcon name="check" size={12} />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            {nextLocked ? (
              <p className="px-inset m-0 px-2.5 py-2 text-lg leading-tight">
                Kế tiếp: {nextLocked.name}
                <span className="block text-base text-gold">{nextLocked.locked}</span>
              </p>
            ) : null}
          </div>
        ) : panel === "info" ? (
          <div className="flex flex-col gap-2 text-lg leading-tight">{info}</div>
        ) : null}
      </Modal>
    </>
  );
}
