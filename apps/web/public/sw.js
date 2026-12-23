// Service worker của Tu Tiên (T32).
// - /api/* không bao giờ đi qua cache: dữ liệu luôn lấy từ máy chủ.
// - Tệp có hash trong /assets/ và ảnh, âm thanh: lấy cache trước, tải lần đầu thì lưu lại.
// - Trang HTML: lấy mạng trước, mất mạng thì dùng bản đã lưu để ít nhất mở được khung game.
const VERSION = "tt-v1";
const SHELL = ["/", "/manifest.webmanifest", "/sprites/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (p) =>
  p.startsWith("/assets/") ||
  p.startsWith("/sprites/") ||
  p.startsWith("/audio/") ||
  p.startsWith("/fx/");

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            void caches.open(VERSION).then((c) => c.put("/", copy));
          }
          return res;
        })
        .catch(() => caches.match("/").then((r) => r ?? Response.error())),
    );
    return;
  }

  if (isStatic(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ??
          fetch(req).then((res) => {
            // Không lưu phản hồi một phần (audio dùng Range) hay lỗi.
            if (res.ok && res.status === 200) {
              const copy = res.clone();
              void caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
