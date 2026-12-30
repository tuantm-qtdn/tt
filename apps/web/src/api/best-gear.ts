import { bestUpgrades, GAME_DATA, type ItemView } from "@tt/shared";
import type { Player } from "./game.tsx";

interface Entry {
  readonly player: Player;
  readonly characterId: string;
  readonly picks: ItemView[];
}

const cache = new WeakMap<readonly ItemView[], Entry>();

/**
 * Các món nút Mặc tốt nhất sẽ mặc. Dò các bộ tốn vài chục mili giây với túi đầy, mà thanh dưới, bảng lực
 * chiến và Hành trang cùng hỏi một câu, nên giữ lại kết quả tới khi túi, hồ sơ hoặc tu sĩ đổi.
 */
export function bestGear(
  player: Player,
  characterId: string,
  items: readonly ItemView[],
): readonly ItemView[] {
  const old = cache.get(items);
  if (old?.player === player && old.characterId === characterId) return old.picks;
  const picks = bestUpgrades(player, characterId, items, GAME_DATA);
  cache.set(items, { player, characterId, picks });
  return picks;
}
