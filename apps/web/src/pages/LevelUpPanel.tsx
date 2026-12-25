import { type CombatElement, elementInfo, elementMatchup, GAME_DATA } from "@tt/shared";
import { useState } from "react";
import { MATCHUP_CLASS } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { SkillLines } from "../components/ui/SkillLines.tsx";
import { ItemIcon, SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import type { LevelUpView } from "../game/bridge.ts";

/** Lựa chọn dự phòng không phải thần thông nên mượn hình vật phẩm. */
const FALLBACK_ITEM: Readonly<Record<string, string>> = {
  "hoi-phuc": "hoi-phuc-dan",
  "linh-thach": "linh-thach",
};

const KIND_LABEL = { active: "Thần thông", passive: "Bị động", fallback: "Dự phòng" } as const;

const nameOf = (id: string) =>
  [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].find((s) => s.id === id)?.name ?? id;

/** Bảng lên cấp: chọn 1 trong 3 (hoặc 4), làm mới, cấm (mục 1.8). Lựa chọn do hàm shared rút. */
export function LevelUpPanel({
  view,
  zoneElement,
  onChoose,
  onReroll,
  onBanish,
}: {
  view: LevelUpView;
  /** Hệ của giới đang đánh, để ghi thần thông nào khắc yêu thú ở đây. */
  zoneElement: CombatElement;
  onChoose: (i: number) => void;
  onReroll: () => void;
  onBanish: (i: number) => void;
}) {
  const [banishing, setBanishing] = useState(false);
  return (
    <div className="absolute inset-0 flex flex-col justify-center-safe gap-2 overflow-y-auto bg-black/70 p-4 pt-[calc(1rem+var(--mep-tren))]">
      <h2 className="m-0 text-center text-3xl text-gold">
        {banishing ? "Chọn thứ muốn cấm" : "Lên cấp"}
      </h2>
      <p className="m-0 text-center text-base text-muted">
        Cấp trong trận, hết trận là về lại từ đầu
      </p>
      {view.cards.map((c, i) => {
        const el = c.element ? elementInfo(c.element) : undefined;
        const m = el ? elementMatchup(el.id, zoneElement) : "neutral";
        return (
          <button
            key={`${c.kind}-${c.id}`}
            type="button"
            onClick={() => {
              if (banishing) {
                setBanishing(false);
                onBanish(i);
              } else onChoose(i);
            }}
            disabled={banishing && c.kind === "fallback"}
            className={`px-frame flex min-h-16 shrink-0 items-center gap-3 bg-panel p-2 text-left disabled:opacity-40 ${
              banishing ? "[--px-c:#f87171]" : c.level === 1 ? "[--px-c:var(--color-jade)]" : ""
            }`}
          >
            {c.kind === "fallback" ? (
              <ItemIcon item={FALLBACK_ITEM[c.id] ?? ""} zoom={2} />
            ) : (
              <SkillIcon skill={c.id} zoom={2} />
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="text-xl text-text">{c.name}</span>
                <span className="text-base text-muted">
                  {c.kind === "fallback"
                    ? ""
                    : c.level === 1
                      ? "Mới"
                      : `Cấp ${c.level}/${c.maxLevel}`}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-x-1 text-base text-muted">
                {el ? <SmallIcon icon={`he-${el.id}`} /> : null}
                {c.effect?.style ?? KIND_LABEL[c.kind]}
                {el ? <span style={{ color: el.color }}>{el.name}</span> : null}
                {m === "neutral" ? null : (
                  <span className={MATCHUP_CLASS[m]}>
                    {m === "countered" ? "▼ bị giới này khắc" : "▲ khắc giới này"}
                  </span>
                )}
                {c.origin ? <span className="text-gold">◆ {c.origin}</span> : null}
              </span>
              <span className="text-lg leading-tight">{c.desc}</span>
              {c.effect ? <SkillLines effect={c.effect} /> : null}
              {c.fusesWith ? (
                <span className="flex items-center gap-1 text-lg leading-tight text-gold">
                  <SkillIcon skill={c.fusesWith} /> Hợp kích với {nameOf(c.fusesWith)}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
      <div className="grid grid-cols-2 gap-2">
        <Button
          onClick={onReroll}
          disabled={view.rerollsLeft <= 0 || banishing}
          className="px-1! whitespace-nowrap"
        >
          <PixelIcon name="reroll" size={16} /> Làm mới ({view.rerollsLeft})
        </Button>
        <Button
          onClick={() => setBanishing((b) => !b)}
          disabled={view.banishesLeft <= 0 && !banishing}
          className={banishing ? "text-[#f87171]" : ""}
        >
          <PixelIcon name={banishing ? "back" : "ban"} size={16} />{" "}
          {banishing ? "Thôi" : `Cấm (${view.banishesLeft})`}
        </Button>
      </div>
    </div>
  );
}
