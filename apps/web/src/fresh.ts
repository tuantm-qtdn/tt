/**
 * App cài trên điện thoại có thể để mở nhiều ngày, hoặc mở bằng khung đã lưu khi máy chủ ngủ, nên vẫn
 * chạy bản cũ sau khi deploy. Mỗi lần mở hay quay lại app thì so với máy chủ, khác thì tải lại trang.
 */
const ENTRY = /\/assets\/index-[\w-]+\.js/;
const TRIED_KEY = "tt-ban-moi";

export const entryOf = (html: string): string | null => ENTRY.exec(html)?.[0] ?? null;

/** Không tải lại giữa trận hay lúc đang gõ; mỗi bản mới chỉ thử một lần để không lặp mãi. */
export const shouldReload = (s: {
  running: string | null;
  latest: string | null;
  tried: string | null;
  path: string;
  typing: boolean;
}): boolean =>
  s.running !== null &&
  s.latest !== null &&
  s.latest !== s.running &&
  s.latest !== s.tried &&
  s.path !== "/run" &&
  !s.typing;

async function check(): Promise<void> {
  // Không phải lượt mở trang nên service worker để yên, câu trả lời luôn từ máy chủ.
  const res = await fetch("/", { cache: "no-store" });
  if (!res.ok) return;
  const latest = entryOf(await res.text());
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  const reload = shouldReload({
    running: entryOf(script?.src ?? ""),
    latest,
    tried: sessionStorage.getItem(TRIED_KEY),
    path: location.pathname,
    typing: document.activeElement instanceof HTMLInputElement,
  });
  if (!reload || !latest) return;
  sessionStorage.setItem(TRIED_KEY, latest);
  location.reload();
}

export function keepFresh(): void {
  // Mất mạng hay trình duyệt chặn lưu trữ thì cứ chạy bản đang có.
  const run = () => void check().catch(() => undefined);
  run();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") run();
  });
}
