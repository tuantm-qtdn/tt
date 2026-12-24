import { type CustomRules, difficultyUnlocked, GAME_DATA, type RunMode } from "@tt/shared";
import type { Player } from "../api/game.tsx";

/** Nội dung POST /runs. */
export interface StartRunBody {
  zoneId: string;
  characterId: string;
  mode: RunMode;
  custom?: CustomRules;
}

const KEY = "tt.tran-truoc";

export function saveLastRun(body: StartRunBody): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(body));
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất nút vào lại nhanh.
  }
}

/** Trận vừa chơi để vào lại ngay, hoặc null nếu chưa có hay không còn vào được. */
export function nextRun(player: Player): StartRunBody | null {
  let b: StartRunBody | null = null;
  try {
    b = JSON.parse(localStorage.getItem(KEY) ?? "null") as StartRunBody | null;
  } catch {
    return null;
  }
  if (!b || !GAME_DATA.zones.some((z) => z.id === b.zoneId)) return null;
  if (!player.characters.some((c) => c.id === b.characterId && c.unlocked)) return null;
  return difficultyUnlocked(b.mode, b.zoneId, player.zones) ? b : null;
}
