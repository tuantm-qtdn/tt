import { useSyncExternalStore } from "react";
import { MUSIC, type MusicKey, SFX, type SfxKey } from "./tracks.ts";
import { assetUrl } from "../asset.ts";

export interface AudioSettings {
  music: boolean;
  sfx: boolean;
}

const STORE_KEY = "tt.audio";

/** Đọc lựa chọn đã lưu; dữ liệu hỏng hoặc trình duyệt chặn lưu thì bật cả hai. */
export function parseSettings(raw: string | null): AudioSettings {
  try {
    const v = JSON.parse(raw ?? "{}") as Partial<AudioSettings> | null;
    return { music: v?.music !== false, sfx: v?.sfx !== false };
  } catch {
    return { music: true, sfx: true };
  }
}

/**
 * Nhạc phát bằng thẻ audio (tải dần, không giải mã cả bài vào bộ nhớ); tiếng động phát bằng Web
 * Audio để không trễ. Âm lượng đã chỉnh sẵn trong file vì iOS không cho đổi âm lượng thẻ audio.
 * Trình duyệt chỉ cho phát sau lần chạm đầu tiên, nên mọi thứ chờ `unlock`.
 */
class GameAudio {
  private settings: AudioSettings = { music: true, sfx: true };
  private readonly listeners = new Set<() => void>();
  private element: HTMLAudioElement | null = null;
  private context: AudioContext | null = null;
  private readonly buffers = new Map<SfxKey, AudioBuffer>();
  private readonly lastAt = new Map<SfxKey, number>();
  private track: MusicKey | null = null;
  private unlocked = false;

  /** Gắn vào trang một lần lúc mở app. */
  install(): void {
    try {
      this.settings = parseSettings(localStorage.getItem(STORE_KEY));
    } catch {
      // Trình duyệt chặn lưu: giữ mặc định.
    }
    // iOS chỉ coi lúc nhấc tay là thao tác người dùng.
    for (const type of ["pointerup", "keydown"]) {
      document.addEventListener(type, () => this.unlock(), { capture: true });
    }
    document.addEventListener("click", (e) => {
      if (e.target instanceof Element && e.target.closest("button:not(:disabled), a")) {
        this.play("nut");
      }
    });
    document.addEventListener("visibilitychange", () => this.sync());
  }

  readonly getSettings = (): AudioSettings => this.settings;

  readonly subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  set(patch: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.settings));
    } catch {
      // Không lưu được thì chỉ có tác dụng tới khi đóng app.
    }
    this.sync();
    for (const fn of this.listeners) fn();
  }

  /** Đổi bài; gọi lại với bài đang phát thì không phát lại từ đầu. */
  music(key: MusicKey): void {
    if (key === this.track) return;
    this.track = key;
    if (this.element) this.load(this.element, key);
    this.sync();
  }

  play(key: SfxKey): void {
    const ctx = this.context;
    const buffer = this.buffers.get(key);
    if (!this.settings.sfx || !ctx || !buffer || ctx.state !== "running") return;
    // Hàng trăm đòn trúng mỗi giây chỉ nên nghe thành vài tiếng.
    if (ctx.currentTime - (this.lastAt.get(key) ?? -1) < SFX[key].gap) return;
    this.lastAt.set(key, ctx.currentTime);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    // Lệch cao độ một chút để tiếng lặp không đều như máy.
    if (SFX[key].vary) source.playbackRate.value = 0.92 + Math.random() * 0.16;
    source.connect(ctx.destination);
    source.start();
  }

  private unlock(): void {
    if (this.unlocked) {
      // iOS tạm ngắt AudioContext khi có cuộc gọi hoặc chuyển app.
      if (this.context && this.context.state !== "running") void this.context.resume();
      if (this.element?.paused && !this.element.ended) this.sync();
      return;
    }
    this.unlocked = true;
    this.element = new Audio();
    if (this.track) this.load(this.element, this.track);
    this.sync();
    if (typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    this.context = ctx;
    void ctx.resume();
    for (const key of Object.keys(SFX) as SfxKey[]) {
      void fetch(assetUrl(`audio/${SFX[key].file}`))
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((b) => this.buffers.set(key, b))
        .catch(() => undefined); // Thiếu một tiếng động không đáng làm hỏng trò chơi.
    }
  }

  private load(el: HTMLAudioElement, key: MusicKey): void {
    el.src = assetUrl(`audio/${MUSIC[key].file}`);
    el.loop = MUSIC[key].loop;
  }

  private sync(): void {
    const el = this.element;
    if (!el || !this.track) return;
    if (this.settings.music && !document.hidden) {
      if (!el.ended) void el.play().catch(() => undefined);
    } else el.pause();
  }
}

export const audio = new GameAudio();

export const useAudioSettings = (): AudioSettings =>
  useSyncExternalStore(audio.subscribe, audio.getSettings);
