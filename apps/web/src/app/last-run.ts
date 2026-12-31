import { difficultyUnlocked, GAME_DATA, StartRunRequest, ZONE_LADDER } from "@tt/shared";
import type { Player } from "../api/game.tsx";

const KEY = "tt.tran-truoc";

/** Giới, tu sĩ, chế độ (gồm bậc độ khó) và tùy chỉnh của trận bắt đầu gần nhất trên máy này. */
export function readLastRun(): StartRunRequest | null {
  try {
    return StartRunRequest.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

/** Thử thách ngày do server bốc, mỗi ngày một khác, nên không nhớ. */
export function rememberRun(body: StartRunRequest): void {
  if (body.mode === "ngay") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(body));
  } catch {
    // Chế độ riêng tư chặn localStorage: lần sau chọn lại từ đầu.
  }
}

/** Quên trận trước khi chơi lại từ đầu hoặc đổi tài khoản. */
export function forgetRun(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Như trên.
  }
}

/**
 * Trận đánh tiếp theo trận trước: cùng giới, cùng độ khó; Leo tháp thì lại từ tầng 1.
 * Không đưa `characterId` thì dùng lại tu sĩ của trận trước. null khi chưa có trận nào hoặc giới, độ khó đó chưa mở.
 */
export function nextRun(
  player: Player,
  characterId?: string,
  last: StartRunRequest | null = readLastRun(),
): StartRunRequest | null {
  const me = player.characters.find((c) => c.id === (characterId ?? last?.characterId));
  if (!last || !me?.unlocked) return null;
  const bottom = ZONE_LADDER[0];
  if (last.mode === "leo-thap" && bottom)
    return { zoneId: bottom.id, characterId: me.id, mode: "leo-thap" };
  const zone = GAME_DATA.zones.find((z) => z.id === last.zoneId);
  if (!zone || !difficultyUnlocked(last.mode, zone.id, player.zones)) return null;
  return { ...last, characterId: me.id };
}
