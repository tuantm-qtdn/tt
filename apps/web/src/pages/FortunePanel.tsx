import type { FortuneView } from "../game/bridge.ts";

/** Bảng kỳ ngộ giữa trận: mỗi lựa chọn ghi rõ được gì, mất gì. */
export function FortunePanel({
  view,
  onChoose,
}: {
  view: FortuneView;
  onChoose: (i: number) => void;
}) {
  return (
    <div className="absolute inset-0 flex flex-col justify-center-safe gap-2 overflow-y-auto bg-black/70 p-4 pt-[calc(1rem+var(--mep-tren))]">
      <h2 className="m-0 text-center text-3xl text-gold">{view.name}</h2>
      <p className="m-0 text-center text-lg leading-tight text-muted">{view.desc}</p>
      {view.options.map((o, i) => (
        <button
          key={o.name}
          type="button"
          disabled={o.blocked !== null}
          onClick={() => onChoose(i)}
          className="px-frame flex min-h-16 shrink-0 flex-col gap-1 bg-panel p-3 text-left disabled:opacity-50"
        >
          <span className="text-xl text-text">{o.name}</span>
          <span className="text-lg leading-tight text-jade">{o.gain}</span>
          {o.cost ? <span className="text-lg leading-tight text-[#f87171]">{o.cost}</span> : null}
          {o.blocked ? <span className="text-lg leading-tight text-muted">{o.blocked}</span> : null}
        </button>
      ))}
    </div>
  );
}
