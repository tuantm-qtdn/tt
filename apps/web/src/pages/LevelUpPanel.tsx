import { type CombatElement, elementInfo, elementMatchup, GAME_DATA } from "@tt/shared";
import { useState } from "react";
import { MATCHUP_CLASS } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { Ribbon } from "../components/ui/Kit.tsx";
import { SkillLines } from "../components/ui/SkillLines.tsx";
import { ItemIcon, SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import type { HudSnapshot, LevelUpView } from "../game/bridge.ts";
import { SkillCell } from "./OwnedSkills.tsx";

/** Lựa chọn dự phòng không phải thần thông nên mượn hình vật phẩm. */
const FALLBACK_ITEM: Readonly<Record<string, string>> = {
  "hoi-phuc": "hoi-phuc-dan",
  "linh-thach": "linh-thach",
};

const KIND_LABEL = { active: "Thần thông", passive: "Bị động", fallback: "Dự phòng" } as const;

const RULES = GAME_DATA.runRules;

const nameOf = (id: string) =>
  [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills].find((s) => s.id === id)?.name ?? id;

/** Bảng lên cấp: chọn 1 trong 3 (hoặc 4), làm mới, cấm (mục 1.8). Lựa chọn do hàm shared rút. */
export function LevelUpPanel({
  view,
  zoneElement,
  onChoose,
  onReroll,
  onBanish,
  own,
}: {
  view: LevelUpView;
  /** Thần thông, bị động và cấp hiện có, để chọn mà không phải nhớ. */
  own: Pick<HudSnapshot, "level" | "actives" | "slots" | "passives">;
  /** Hệ của giới đang đánh, để ghi thần thông nào khắc yêu thú ở đây. */
  zoneElement: CombatElement;
  onChoose: (i: number) => void;
  onReroll: () => void;
  onBanish: (i: number) => void;
}) {
  const [banishing, setBanishing] = useState(false);
  return (
    <div className="absolute inset-0 z-20 flex flex-col gap-3 overflow-y-auto bg-[#080b12d1] px-3.5 pad:justify-center-safe pad:px-[max(14px,calc(50%-320px))] pb-[max(20px,env(safe-area-inset-bottom))] pt-[calc(20px+var(--mep-tren))]">
      <Ribbon
        color={banishing ? "#ff8f85" : "var(--color-gold)"}
        sub={
          banishing
            ? "Thứ bị cấm sẽ không hiện lại trong trận này"
            : "Chọn một, hết trận là về lại từ đầu"
        }
      >
        {banishing ? "Chọn thứ muốn cấm" : `Cấp ${own.level}`}
      </Ribbon>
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
            className={`px-btn flex min-h-[116px] shrink-0 items-center gap-3 p-2.5 text-left disabled:opacity-40 ${
              banishing
                ? "bg-panel [--px-c:#a33a30]"
                : c.fusesWith
                  ? "bg-on [--px-c:var(--color-gold)]"
                  : "bg-panel"
            }`}
          >
            <span
              className={`px-frame grid size-[76px] shrink-0 place-items-center bg-panel-2 ${c.fusesWith ? "[--px-c:var(--color-gold)]" : ""}`}
            >
              {c.kind === "fallback" ? (
                <ItemIcon item={FALLBACK_ITEM[c.id] ?? ""} zoom={2} />
              ) : (
                <SkillIcon skill={c.id} zoom={2} />
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex w-full items-baseline justify-between gap-2">
                <span className="text-2xl leading-none text-gold">{c.name}</span>
                <span className="shrink-0 text-lg leading-none text-jade">
                  {c.kind === "fallback"
                    ? ""
                    : c.level === 1
                      ? "Mới"
                      : `${c.level - 1} → ${c.level}${c.level === c.maxLevel ? " tối đa" : ""}`}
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
              {c.closes ? (
                <span className="text-lg leading-tight text-[#ffb27a]">
                  Nhận rồi thì {nameOf(c.closes)} không ra nữa
                </span>
              ) : null}
              {c.fusesWith ? (
                <span className="flex items-center gap-1 text-lg leading-tight text-gold">
                  <SkillIcon skill={c.fusesWith} /> Hợp kích với {nameOf(c.fusesWith)}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
      <div className="mt-auto pad:mt-0 flex shrink-0 flex-wrap items-center justify-center gap-1.5 pt-1">
        <span className="w-full text-center text-base leading-none text-muted">
          Công kích {own.slots.filter((s) => s === "cong-kich").length}/{RULES.maxActiveSkills} · Bị
          động {own.passives.length}/{RULES.maxPassiveSkills}
        </span>
        {own.actives.map((s) => (
          <SkillCell key={s.id} {...s} small hot />
        ))}
        {own.passives.map((s) => (
          <SkillCell key={s.id} {...s} small />
        ))}
      </div>
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Button
          onClick={onReroll}
          disabled={view.rerollsLeft <= 0 || banishing}
          sub={`còn ${view.rerollsLeft} lượt`}
          className="min-h-14"
        >
          <PixelIcon name="reroll" size={16} /> Làm mới
        </Button>
        <Button
          onClick={() => setBanishing((b) => !b)}
          disabled={view.banishesLeft <= 0 && !banishing}
          variant={banishing ? "danger" : "secondary"}
          sub={banishing ? "quay lại chọn" : `còn ${view.banishesLeft} lượt`}
          className="min-h-14"
        >
          <PixelIcon name={banishing ? "back" : "ban"} size={16} /> {banishing ? "Thôi" : "Cấm"}
        </Button>
      </div>
    </div>
  );
}
