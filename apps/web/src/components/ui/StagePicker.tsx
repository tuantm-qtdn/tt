import { type ElementId, ELEMENTS } from "@tt/shared";
import type { ReactNode } from "react";
import { groundTexture } from "../../game/sprite-manifest.ts";
import { Weather, ZONE_WEATHER } from "./Fx.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { BossIcon, SmallIcon } from "./SheetIcon.tsx";
import { assetUrl } from "../../asset.ts";

export interface Stage {
  /** Mã giới, cũng là khóa ảnh nền. */
  readonly zoneId: string;
  readonly boss: string;
  readonly element: ElementId;
  readonly name: string;
  /** Dòng ngắn dưới tên. */
  readonly note: string;
  readonly done: boolean;
  /** Lý do chưa vào được; null là vào được. */
  readonly locked: string | null;
}

export interface StagePickerProps {
  label: string;
  stages: readonly Stage[];
  value: string;
  onChange: (zoneId: string) => void;
  /** Chi tiết màn đang chọn, nằm trong thẻ lớn. */
  children?: ReactNode;
}

const ground = (zoneId: string) => `url(${assetUrl(`sprites/${groundTexture(zoneId)}.png`)})`;

/** Chọn màn: thẻ lớn của màn đang chọn (nền và boss thật), dưới là lưới ô nhỏ mọi màn. */
export function StagePicker({ label, stages, value, onChange, children }: StagePickerProps) {
  const cur = stages.find((s) => s.zoneId === value) ?? stages[0];
  if (!cur) return null;
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div className="px-frame bg-panel [--px-c:var(--color-gold)]">
        <div
          className="relative flex h-[132px] items-end justify-between"
          style={{
            backgroundImage: `linear-gradient(#0a0d1400 35%, #0a0d14d9), ${ground(cur.zoneId)}`,
            imageRendering: "pixelated",
          }}
        >
          <Weather name={ZONE_WEATHER[cur.zoneId] ?? "clouds"} />
          <div className="relative min-w-0 p-3 leading-none">
            <h2 className="m-0 text-3xl font-normal text-gold">{cur.name}</h2>
            <p className="m-0 mt-1.5 text-lg leading-none">{cur.note}</p>
          </div>
          <span className={`relative m-3 mb-2 ${cur.locked ? "brightness-[.35] grayscale" : ""}`}>
            <BossIcon boss={cur.boss} zoom={3} />
          </span>
        </div>
        {cur.locked || children ? (
          <div className="flex flex-col gap-1 p-3 text-lg">
            {cur.locked ? (
              <p className="m-0 flex items-center gap-2 text-gold">
                <PixelIcon name="lock" size={16} /> {cur.locked}
              </p>
            ) : null}
            {children}
          </div>
        ) : null}
      </div>
      <div role="group" aria-label={`Danh sách: ${label}`} className="grid grid-cols-5 gap-1.5">
        {stages.map((s) => (
          <button
            key={s.zoneId}
            type="button"
            aria-label={`${s.name}, hệ ${ELEMENTS.find((e) => e.id === s.element)?.name}${s.locked ? `, ${s.locked}` : s.done ? ", đã phá đảo" : ""}`}
            aria-pressed={s.zoneId === cur.zoneId}
            onClick={() => onChange(s.zoneId)}
            className={`px-frame relative grid h-12 min-w-0 place-items-center overflow-hidden ${
              s.zoneId === cur.zoneId ? "[--px-c:var(--color-gold)]" : ""
            }`}
            style={{ backgroundImage: ground(s.zoneId), imageRendering: "pixelated" }}
          >
            <span className={s.locked ? "brightness-[.3] grayscale" : ""}>
              <BossIcon boss={s.boss} />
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
    </section>
  );
}
