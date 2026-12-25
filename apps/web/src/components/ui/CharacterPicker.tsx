import { CHARACTER_TIERS, characterRow, GAME_DATA, REALMS } from "@tt/shared";
import type { Player } from "../../api/game.tsx";
import { selectCharacter, useSelectedCharacter } from "../../app/selected-character.ts";
import { combatElementOf, ElementTag } from "./Affinity.tsx";
import { CharacterIcon } from "./SheetIcon.tsx";

/** Hàng tu sĩ đã mở khóa. Mỗi tu sĩ tu luyện riêng, nên chọn ở đây là đổi cho mọi màn. */
export function CharacterPicker({ player }: { player: Player }) {
  const id = useSelectedCharacter(player);
  const def = GAME_DATA.characters.find((c) => c.id === id);
  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label="Chọn tu sĩ" className="grid grid-cols-5 gap-1.5">
        {player.characters
          .filter((c) => c.unlocked)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={GAME_DATA.characters.find((x) => x.id === c.id)?.name ?? c.id}
              aria-pressed={c.id === id}
              onClick={() => selectCharacter(c.id)}
              className={`px-frame grid h-12 place-items-center ${
                c.id === id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
              }`}
            >
              <CharacterIcon character={c.id} />
            </button>
          ))}
      </div>
      {def ? (
        <p className="m-0 px-1 text-lg leading-tight">
          <span className="text-gold">{def.name}</span>{" "}
          <ElementTag id={combatElementOf(def.id) ?? "kim"} />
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
