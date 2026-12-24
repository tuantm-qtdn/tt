import { difficultyUnlocked, GAME_DATA, StartRunRequest } from "@tt/shared";
import type { Player } from "../api/game.tsx";
import { nextTowerZone, towerRows } from "../pages/ThapPanel.tsx";

const KEY = "tt.tran-truoc";

const LastRun = StartRunRequest.omit({ characterId: true });
export type LastRun = Omit<StartRunRequest, "characterId">;

/** Giới, chế độ (gồm bậc độ khó) và tùy chỉnh của trận bắt đầu gần nhất trên máy này. */
export function readLastRun(): LastRun | null {
  try {
    return LastRun.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null")).data ?? null;
  } catch {
    return null;
  }
}

/** Thử thách ngày do server bốc, mỗi ngày một khác, nên không nhớ. */
export function rememberRun({ zoneId, mode, custom }: StartRunRequest): void {
  if (mode === "ngay") return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ zoneId, mode, custom }));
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
 * Trận đánh tiếp của một tu sĩ theo trận trước: cùng giới, cùng độ khó; Leo tháp thì trọng kế tiếp.
 * null khi chưa có trận nào hoặc tu sĩ này chưa vào được giới đó.
 */
export function nextRun(
  player: Player,
  characterId: string,
  last: LastRun | null = readLastRun(),
): StartRunRequest | null {
  if (!last) return null;
  if (last.mode === "leo-thap")
    return { zoneId: nextTowerZone(towerRows(player.zones)), characterId, mode: "leo-thap" };
  const zone = GAME_DATA.zones.find((z) => z.id === last.zoneId);
  const realm = player.characters.find((c) => c.id === characterId)?.realmLevel ?? 0;
  if (!zone || realm < zone.unlockRealm) return null;
  if (!difficultyUnlocked(last.mode, zone.id, player.zones)) return null;
  return { ...last, characterId };
}
