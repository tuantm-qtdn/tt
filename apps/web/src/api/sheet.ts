import { type CharacterSheet, characterSheet, GAME_DATA, type ItemView } from "@tt/shared";
import { useMemo } from "react";
import { type Upgrade, upgradesFor } from "../components/ui/LucChien.tsx";
import type { Player } from "./game.tsx";

/** Bảng chỉ số và những chỗ còn nâng được của một tu sĩ; null khi túi đồ chưa tải xong. */
export const useSheet = (
  player: Player | null,
  characterId: string,
  items: readonly ItemView[] | null,
): { sheet: CharacterSheet; upgrades: Upgrade[] } | null =>
  useMemo(
    () =>
      player && items
        ? {
            sheet: characterSheet(
              player,
              characterId,
              items.filter((i) => i.equippedBy === characterId),
              GAME_DATA,
            ),
            upgrades: upgradesFor(player, characterId, items),
          }
        : null,
    [player, characterId, items],
  );
