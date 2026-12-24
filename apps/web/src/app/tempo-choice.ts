import { TEMPOS } from "@tt/shared";

/** Bậc tốc độ người chơi dùng gần nhất, để trận sau vào là đúng tốc độ đó. */
const KEY = "tt.toc-do";

export function savedTempo(): number {
  try {
    const i = Number(localStorage.getItem(KEY));
    return TEMPOS[i] ? i : 0;
  } catch {
    return 0;
  }
}

export function saveTempo(index: number): void {
  try {
    localStorage.setItem(KEY, String(index));
  } catch {
    // Trình duyệt chặn lưu trữ: trận sau về x1.
  }
}
