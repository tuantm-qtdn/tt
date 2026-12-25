import { type ElementId, ELEMENTS } from "@tt/shared";
import { type ReactNode, useState } from "react";
import { groundTexture } from "../../game/sprite-manifest.ts";
import { assetUrl } from "../../asset.ts";
import { Arrow } from "./Arrow.tsx";
import { Weather, ZONE_WEATHER } from "./Fx.tsx";
import { Modal } from "./Modal.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { InfoButton } from "./Screen.tsx";
import { BossIcon, SmallIcon } from "./SheetIcon.tsx";

export interface Stage {
  /** Mã giới, cũng là khóa ảnh nền. */
  readonly zoneId: string;
  readonly boss: string;
  readonly element: ElementId;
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

const ground = (zoneId: string) => `url(${assetUrl(`sprites/${groundTexture(zoneId)}.png`)})`;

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
      className="px-frame relative flex min-h-[164px] flex-1 flex-col justify-between overflow-hidden [--px-c:var(--color-gold)]"
      style={{
        backgroundImage: `linear-gradient(#0a0d1422 30%, #0a0d14d9), ${ground(props.zoneId)}`,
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
          className={`[@media(max-height:700px)]:scale-[.667] ${props.locked ? "brightness-[.35] grayscale" : ""}`}
        >
          <BossIcon boss={props.boss} zoom={3} />
        </span>
        {props.next ?? <span />}
      </div>
      <div className="relative bg-ink/70 p-2 text-center leading-none">
        <h2 className="m-0 text-[28px] font-normal leading-none text-gold">{props.name}</h2>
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
            <InfoButton label={`Chi tiết ${cur.name}`} onClick={() => setPanel("info")} />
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
      <Modal
        open={panel !== null}
        title={panel === "all" ? label : cur.name}
        onClose={() => setPanel(null)}
      >
        {panel === "all" ? (
          <div role="group" aria-label={label} className="grid grid-cols-5 gap-2">
            {stages.map((s) => (
              <button
                key={s.zoneId}
                type="button"
                aria-label={`${s.name}, hệ ${ELEMENTS.find((e) => e.id === s.element)?.name}${s.locked ? `, ${s.locked}` : s.done ? ", đã phá đảo" : ""}`}
                aria-pressed={s.zoneId === cur.zoneId}
                onClick={() => {
                  onChange(s.zoneId);
                  setPanel(null);
                }}
                className={`px-frame relative grid h-[62px] min-w-0 place-items-center overflow-hidden ${
                  s.zoneId === cur.zoneId ? "[--px-c:var(--color-gold)]" : ""
                }`}
                style={{ backgroundImage: ground(s.zoneId), imageRendering: "pixelated" }}
              >
                <span className={s.locked ? "brightness-[.3] grayscale" : ""}>
                  <BossIcon boss={s.boss} zoom={1.5} />
                </span>
                <span className="absolute left-0 top-0 grid bg-ink/70">
                  <SmallIcon icon={`he-${s.element}`} />
                </span>
                {s.locked ? (
                  <span className="absolute bottom-0.5 right-0.5 text-muted">
                    <PixelIcon name="lock" size={12} />
                  </span>
                ) : s.done ? (
                  <span className="absolute bottom-0 right-0 bg-ink p-0.5 text-jade">
                    <PixelIcon name="check" size={12} />
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        ) : panel === "info" ? (
          <div className="flex flex-col gap-2 text-lg leading-tight">{info}</div>
        ) : null}
      </Modal>
    </>
  );
}
