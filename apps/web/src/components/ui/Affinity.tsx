import {
  AFFINITY,
  ASPECT_CLASHES,
  characterCombatElement,
  characterElement,
  type CombatElement,
  ELEMENT_COUNTERS,
  elementInfo,
  type ElementId,
  elementMatchup,
  ELEMENTS,
  GAME_DATA,
  type Matchup,
} from "@tt/shared";
import { SmallIcon } from "./SheetIcon.tsx";

/** Tên hệ kèm hình và màu, dùng ở mọi chỗ nhắc tới ngũ hành. */
export function ElementTag({ id }: { id: CombatElement }) {
  const el = elementInfo(id);
  return (
    <span className="whitespace-nowrap" style={{ color: el?.color }}>
      <SmallIcon icon={`he-${id}`} /> {el?.name}
    </span>
  );
}

/** Các hệ của boss theo thứ tự lộ ra; boss một hệ thì không cần ghi. */
export function BossElements({ list }: { list: readonly CombatElement[] }) {
  if (list.length < 2) return null;
  return (
    <span className="flex flex-wrap gap-x-2">
      <span className="text-muted">Boss đổi hệ:</span>
      {list.map((e) => (
        <ElementTag key={e} id={e} />
      ))}
    </span>
  );
}

/** Hệ khắc được hệ này; Hỗn Độn thì không có. */
export const counterOf = (id: CombatElement): CombatElement | null =>
  ASPECT_CLASHES[id] ?? ELEMENTS.find((e) => ELEMENT_COUNTERS[e.id] === id)?.id ?? null;

/** Hệ gốc của tu sĩ, dùng cho linh căn và đồ có hệ. */
export const elementOf = (characterId: string): ElementId | null => {
  const c = GAME_DATA.characters.find((x) => x.id === characterId);
  return c ? characterElement(c) : null;
};

/** Hệ của tu sĩ khi xét khắc chế. */
export const combatElementOf = (characterId: string): CombatElement | null => {
  const c = GAME_DATA.characters.find((x) => x.id === characterId);
  return c ? characterCombatElement(c) : null;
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
  clash: "text-gold",
  neutral: "text-muted",
  countered: "text-[#ff8f85]",
} as const;

/** Dấu cạnh tên khi hệ tu sĩ có liên quan tới hệ của giới. */
export const MATCHUP_MARK = { counters: "▲", clash: "◆", countered: "▼" } as const;

const SHORT = { counters: "bạn khắc", clash: "khắc lẫn nhau", countered: "bạn bị khắc" } as const;
const LONG = {
  counters: "khắc hệ này",
  clash: "và hệ này khắc lẫn nhau",
  countered: "bị khắc",
} as const;

/** Hệ của giới trong một dòng, kèm ▲ khi tu sĩ khắc giới này, ▼ khi bị khắc, ◆ khi khắc lẫn nhau. */
export function Matchup({ element, characterId }: { element: CombatElement; characterId: string }) {
  const own = combatElementOf(characterId);
  const m = own ? elementMatchup(own, element) : "neutral";
  return (
    <>
      <ElementTag id={element} />
      {m === "neutral" ? null : (
        <span className={`whitespace-nowrap ${MATCHUP_CLASS[m]}`}>
          {" "}
          · {MATCHUP_MARK[m]} {SHORT[m]}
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
  element: CombatElement;
  characterId: string;
}) {
  const c = GAME_DATA.characters.find((x) => x.id === characterId);
  const best = counterOf(element);
  const fit = GAME_DATA.characters.filter((x) => characterCombatElement(x) === best);
  const m = c ? elementMatchup(characterCombatElement(c), element) : "neutral";
  return (
    <div className="flex flex-col gap-0.5">
      <p className="m-0">
        <span className="text-muted">Yêu thú chủ yếu hệ</span> <ElementTag id={element} />
      </p>
      {c ? (
        <p className={`m-0 ${MATCHUP_CLASS[m]}`}>
          {m === "neutral"
            ? `${c.name} không khắc cũng không bị khắc`
            : `${c.name} ${LONG[m]}: ${affinityText(m)}`}
        </p>
      ) : null}
      {best ? (
        <p className="m-0">
          <span className="text-muted">Khắc giới này: thần thông</span> <ElementTag id={best} />
          <span className="text-muted">, tu sĩ</span> {fit.map((x) => x.name).join(", ")}
        </p>
      ) : (
        <p className="m-0 text-muted">Không hệ nào khắc được giới này, cũng không ai bị khắc</p>
      )}
    </div>
  );
}
