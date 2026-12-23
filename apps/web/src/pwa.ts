/** PWA (T32): đăng ký service worker, nút cài lên màn hình chính, khóa màn hình dọc. */

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone/iPad Safari không có nút cài tự động, phải dùng Chia sẻ → Thêm vào MH chính. */
export function isIos(ua: string = navigator.userAgent): boolean {
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

export const pwa = {
  canInstall: () => deferred !== null,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  async install(): Promise<boolean> {
    const e = deferred;
    if (!e) return false;
    deferred = null;
    emit();
    await e.prompt();
    return (await e.userChoice).outcome === "accepted";
  },
  setup(register: boolean) {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      emit();
    });
    window.addEventListener("appinstalled", () => {
      deferred = null;
      emit();
    });
    if (register && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      });
    }
    // Khóa dọc chỉ được khi chạy như app đã cài; trình duyệt thường bỏ qua lời gọi này.
    if (isStandalone()) {
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      o.lock?.("portrait").catch(() => undefined);
    }
  },
};
