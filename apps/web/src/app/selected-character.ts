import { useSyncExternalStore } from "react";
import { type CharacterRow, characterRow } from "@tt/shared";
import type { Player } from "../api/game.tsx";
import { forgetRun } from "./last-run.ts";

const KEY = "tt.tu-si";
const listeners = new Set<() => void>();
let current: string | null = null;

function read(): string | null {
  if (current === null) {
    try {
      current = localStorage.getItem(KEY);
    } catch {
      // Chế độ riêng tư chặn localStorage: chỉ nhớ trong phiên.
    }
  }
  return current;
}

export function selectCharacter(id: string): void {
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // Như trên.
  }
  listeners.forEach((f) => f());
}

/** Quên tu sĩ đang chọn và trận trước khi chơi lại từ đầu hoặc đổi tài khoản. */
export function forgetCharacter(): void {
  forgetRun();
  current = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Như trên.
  }
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

/** Tu sĩ đang chọn, dùng chung cho mọi màn. Luôn là một tu sĩ đã mở khóa. */
export function useSelectedCharacter(player: Player | null): string {
  const saved = useSyncExternalStore(subscribe, read, () => null);
  const unlocked = player?.characters.filter((c) => c.unlocked) ?? [];
  return unlocked.find((c) => c.id === saved)?.id ?? unlocked[0]?.id ?? "kiem-tu";
}

/** Tiến trình riêng của tu sĩ đang chọn: cảnh giới, tu vi, Đạo chủng, công pháp đang lắp. */
export const useSelectedRow = (player: Player | null): CharacterRow =>
  characterRow(player ?? { characters: [] }, useSelectedCharacter(player));
