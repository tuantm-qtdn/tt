import {
  ENHANCE_MAIN_PER_LEVEL,
  GAME_DATA,
  GEAR_SLOTS,
  GEAR_STAT_INFO,
  type GearSlot,
  type ItemView,
  QUALITIES,
} from "@tt/shared";
import type { ReactNode } from "react";
import { ItemFace } from "./ItemCell.tsx";
import { PixelIcon } from "./PixelIcon.tsx";
import { ItemIcon } from "./SheetIcon.tsx";

const LEFT = GEAR_SLOTS.slice(0, 5);
const RIGHT = GEAR_SLOTS.slice(5);
const nameOf = (item: ItemView) =>
  GAME_DATA.gearTemplates.find((t) => t.id === item.templateId)?.name ?? item.templateId;

/** Chỉ số chính viết gọn cho ô hẹp: "+24,5%". Pháp bảo không có thì ghi tên phẩm. */
function shortMain(item: ItemView): string {
  const m = item.main[0];
  if (!m) return QUALITIES.find((q) => q.id === item.quality)?.name ?? "";
  const raw = m.value * (1 + ENHANCE_MAIN_PER_LEVEL * item.enhanceLevel);
  const v = raw >= 100 ? Math.round(raw) : Math.round(raw * 10) / 10;
  return `+${v.toLocaleString("vi-VN")}${GEAR_STAT_INFO[m.stat].pct ? "%" : ""}`;
}

/** Hình món đồ đang mặc, hoặc ô trống viền đứt có dấu cộng và bóng của loại đồ. */
export function SlotFace({ slot, item }: { slot: GearSlot; item: ItemView | undefined }) {
  if (item) return <ItemFace item={item} />;
  return (
    <span className="relative grid aspect-square w-full place-items-center border-2 border-dashed border-line bg-ink">
      <span className="opacity-25 brightness-0 invert">
        <ItemIcon item={GAME_DATA.gearTemplates.find((t) => t.slot === slot)?.id ?? ""} />
      </span>
      <span className="absolute bottom-0 right-1 text-2xl leading-none text-muted">+</span>
    </span>
  );
}

/**
 * Hình nhân trang bị: mười ô quanh tu sĩ, mỗi ô ghi tên loại đồ. Ô trống viền đứt; ô có món tốt
 * hơn trong túi thì có mũi tên.
 */
export function GearDoll({
  worn,
  selected,
  better,
  onPick,
  children,
}: {
  worn: readonly ItemView[];
  selected: GearSlot | "";
  better: ReadonlySet<GearSlot>;
  onPick: (slot: GearSlot) => void;
  children: ReactNode;
}) {
  const column = (slots: typeof GEAR_SLOTS, mirror: boolean) => (
    <div className="flex shrink-0 flex-col gap-1.5">
      {slots.map((s) => {
        const item = worn.find((i) => i.slot === s.id);
        const color = QUALITIES.find((q) => q.id === item?.quality)?.color;
        const on = selected === s.id;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            aria-label={`${s.name}: ${item ? `đang mặc ${nameOf(item)}` : "trống"}${
              better.has(s.id) ? ", có món tốt hơn" : ""
            }`}
            onClick={() => onPick(s.id)}
            className={`flex w-[114px] items-center gap-1.5 ${mirror ? "flex-row-reverse text-right" : "text-left"} ${
              on ? "bg-on outline-2 outline-gold" : ""
            }`}
          >
            <span className="relative w-12 shrink-0">
              <SlotFace slot={s.id} item={item} />
              {better.has(s.id) ? (
                <span className="absolute -right-1 -top-1 bg-ink text-jade">
                  <PixelIcon name="up" size={16} />
                </span>
              ) : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col whitespace-nowrap text-base leading-none">
              <span className={on ? "text-gold" : "text-muted"}>{s.name}</span>
              <span className="mt-1" style={{ color }}>
                {item ? shortMain(item) : "Trống"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
  return (
    <section aria-label="Đồ đang mặc" className="flex justify-between gap-1">
      {column(LEFT, false)}
      <div className="flex min-w-0 flex-1 flex-col items-center justify-between text-center">
        {children}
      </div>
      {column(RIGHT, true)}
    </section>
  );
}
