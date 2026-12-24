import {
  CHARACTER_TIERS,
  characterRow,
  type ElementId,
  elementMatchup,
  GAME_DATA,
  REALMS,
} from "@tt/shared";
import type { Player } from "../../api/game.tsx";
import { selectCharacter, useSelectedCharacter } from "../../app/selected-character.ts";
import { elementOf, ElementTag, MATCHUP_CLASS } from "./Affinity.tsx";
import { CharacterIcon } from "./SheetIcon.tsx";

const MARK = { counters: "▲", countered: "▼" } as const;
const MARK_LABEL = { counters: ", khắc hệ giới này", countered: ", bị giới này khắc" } as const;

/**
 * Hàng tu sĩ đã mở khóa. Mỗi tu sĩ tu luyện riêng, nên chọn ở đây là đổi cho mọi màn.
 * `against` là hệ của giới sắp vào: tu sĩ khắc hệ đó có dấu ▲, bị khắc có dấu ▼.
 */
export function CharacterPicker({
  player,
  against,
}: {
  player: Player;
  against?: ElementId | undefined;
}) {
  const id = useSelectedCharacter(player);
  const def = GAME_DATA.characters.find((c) => c.id === id);
  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label="Chọn tu sĩ" className="grid grid-cols-5 gap-1.5">
        {player.characters
          .filter((c) => c.unlocked)
          .map((c) => {
            const el = elementOf(c.id);
            const m = el && against ? elementMatchup(el, against) : "neutral";
            return (
              <button
                key={c.id}
                type="button"
                aria-label={`${GAME_DATA.characters.find((x) => x.id === c.id)?.name ?? c.id}${m === "neutral" ? "" : MARK_LABEL[m]}`}
                aria-pressed={c.id === id}
                onClick={() => selectCharacter(c.id)}
                className={`px-frame relative grid h-12 place-items-center ${
                  c.id === id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
                }`}
              >
                <CharacterIcon character={c.id} />
                {m === "neutral" ? null : (
                  <span
                    aria-hidden
                    className={`absolute right-1 top-0 text-base leading-none ${MATCHUP_CLASS[m]}`}
                  >
                    {MARK[m]}
                  </span>
                )}
              </button>
            );
          })}
      </div>
      {def ? (
        <p className="m-0 px-1 text-lg leading-tight">
          <span className="text-gold">{def.name}</span>{" "}
          <ElementTag id={elementOf(def.id) ?? "kim"} />
          <span className="text-muted">
            {" "}
            · bậc {CHARACTER_TIERS[def.tier].name} ·{" "}
            {REALMS[characterRow(player, id).realmLevel]?.name}
          </span>
        </p>
      ) : null}
    </div>
  );
}
