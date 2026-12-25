import {
  AFFINITY,
  characterElement,
  ELEMENT_COUNTERS,
  type ElementId,
  elementMatchup,
  ELEMENTS,
  GAME_DATA,
  type Matchup,
} from "@tt/shared";
import { SmallIcon } from "./SheetIcon.tsx";

/** Tên hệ kèm hình và màu, dùng ở mọi chỗ nhắc tới ngũ hành. */
export function ElementTag({ id }: { id: ElementId }) {
  const el = ELEMENTS.find((e) => e.id === id);
  return (
    <span className="whitespace-nowrap" style={{ color: el?.color }}>
      <SmallIcon icon={`he-${id}`} /> {el?.name}
    </span>
  );
}

/** Hệ khắc được hệ này. */
export const counterOf = (id: ElementId): ElementId =>
  ELEMENTS.find((e) => ELEMENT_COUNTERS[e.id] === id)?.id ?? id;

export const elementOf = (characterId: string): ElementId | null => {
  const c = GAME_DATA.characters.find((x) => x.id === characterId);
  return c ? characterElement(c) : null;
};

const pct = (mult: number) => {
  const v = Math.round((mult - 1) * 100);
  return `${v > 0 ? "+" : "−"}${Math.abs(v)}%`;
};

/** "sát thương +20%, nhận −20%" */
export const affinityText = (m: Exclude<Matchup, "neutral">): string =>
  `sát thương ${pct(AFFINITY[m].dealt)}, nhận ${pct(AFFINITY[m].taken)}`;

export const MATCHUP_CLASS = {
  counters: "text-jade",
  neutral: "text-muted",
  countered: "text-[#ff8f85]",
} as const;

/** Hệ của giới trong một dòng, kèm ▲ khi tu sĩ khắc giới này hoặc ▼ khi bị khắc. */
export function Matchup({ element, characterId }: { element: ElementId; characterId: string }) {
  const own = elementOf(characterId);
  const m = own ? elementMatchup(own, element) : "neutral";
  return (
    <>
      <ElementTag id={element} />
      {m === "neutral" ? null : (
        <span className={`whitespace-nowrap ${MATCHUP_CLASS[m]}`}>
          {" "}
          · {m === "counters" ? "▲ bạn khắc" : "▼ bạn bị khắc"}
        </span>
      )}
    </>
  );
}

/** Hệ của giới và tu sĩ đang chọn hợp hay không, để biết trước khi vào trận. */
export function ZoneAffinity({
  element,
  characterId,
}: {
  element: ElementId;
  characterId: string;
}) {
  const c = GAME_DATA.characters.find((x) => x.id === characterId);
  const best = counterOf(element);
  const fit = GAME_DATA.characters.filter((x) => characterElement(x) === best);
  const m = c ? elementMatchup(characterElement(c), element) : "neutral";
  return (
    <div className="flex flex-col gap-0.5">
      <p className="m-0">
        <span className="text-muted">Yêu thú chủ yếu hệ</span> <ElementTag id={element} />
      </p>
      {c ? (
        <p className={`m-0 ${MATCHUP_CLASS[m]}`}>
          {m === "neutral"
            ? `${c.name} không khắc cũng không bị khắc`
            : `${c.name} ${m === "counters" ? "khắc hệ này" : "bị khắc"}: ${affinityText(m)}`}
        </p>
      ) : null}
      <p className="m-0">
        <span className="text-muted">Khắc giới này: thần thông</span> <ElementTag id={best} />
        <span className="text-muted">, tu sĩ</span> {fit.map((x) => x.name).join(", ")}
      </p>
    </div>
  );
}
