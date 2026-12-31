import { Ribbon } from "../components/ui/Kit.tsx";
import type { FortuneView } from "../game/bridge.ts";

/** Bảng kỳ ngộ hoặc cửa tháp giữa trận: mỗi lựa chọn ghi rõ được gì (ngọc), mất gì (đỏ). */
export function FortunePanel({
  view,
  onChoose,
}: {
  view: FortuneView;
  onChoose: (i: number) => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-center-safe gap-3 overflow-y-auto bg-[#080b12b8] px-4 pad:px-[max(14px,calc(50%-320px))] pb-[max(24px,env(safe-area-inset-bottom))] pt-[calc(1rem+var(--mep-tren))]">
      <Ribbon>{view.kind === "door" ? "Thông Thiên Tháp" : "Kỳ ngộ"}</Ribbon>
      <div className="px-frame bg-panel px-3 py-4 text-center [--px-c:var(--color-gold)]">
        <p className="m-0 text-[28px] leading-none text-gold">{view.name}</p>
        <p className="m-0 mt-2 text-xl leading-tight">{view.desc}</p>
      </div>
      {view.options.map((o, i) => (
        <button
          key={o.name}
          type="button"
          disabled={o.blocked !== null}
          onClick={() => onChoose(i)}
          className="px-btn flex min-h-20 shrink-0 flex-col justify-center gap-1 bg-panel px-3.5 pb-3 pt-2.5 text-left disabled:opacity-50"
        >
          <span className="text-2xl leading-none text-gold">{o.name}</span>
          <span className="text-lg leading-tight text-jade">{o.gain}</span>
          {o.cost ? <span className="text-lg leading-tight text-[#ff8f85]">{o.cost}</span> : null}
          {o.blocked ? <span className="text-lg leading-tight text-muted">{o.blocked}</span> : null}
        </button>
      ))}
    </div>
  );
}
