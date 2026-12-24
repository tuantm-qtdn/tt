// Service worker của Tu Tiên (T32).
// - /api/* không bao giờ đi qua cache: dữ liệu luôn lấy từ máy chủ.
// - Tệp có hash trong /assets/: lấy cache trước.
// - Ảnh, âm thanh (/sprites, /audio, /fx) có ?v=<hash>: lấy cache trước, mỗi file chỉ giữ bản mới nhất.
// - Ảnh, âm thanh không có ?v=: lấy mạng trước, mất mạng mới dùng cache.
// - Trang HTML: lấy mạng trước; mất mạng hoặc máy chủ đang ngủ thì dùng bản đã lưu.
// Đổi VERSION thì cache cũ bị xóa khi service worker mới kích hoạt.
const VERSION = "tt-v3";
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

const isHashed = (p) => p.startsWith("/assets/");
const isMedia = (p) => p.startsWith("/sprites/") || p.startsWith("/audio/") || p.startsWith("/fx/");

const save = (req, res) => {
  // Không lưu phản hồi một phần (audio dùng Range) hay lỗi.
  if (res.ok && res.status === 200) {
    const copy = res.clone();
    void caches.open(VERSION).then((c) => c.put(req, copy));
  }
  return res;
};

/**
 * Lưu bản mới của một file và bỏ bản cũ. Máy chủ chỉ cho "immutable" khi hash khớp file đang có, nên
 * không khớp (đang deploy dở) thì không lưu.
 */
const saveVersion = (req, res) => {
  if (res.status === 200 && (res.headers.get("cache-control") ?? "").includes("immutable")) {
    const copy = res.clone();
    void caches
      .open(VERSION)
      .then((c) => c.delete(req, { ignoreSearch: true }).then(() => c.put(req, copy)));
  }
  return res;
};

/** Máy chủ ngủ thì trang có khi hơn một phút mới về. Quá mức này thì mở bản đã lưu, có màn chờ riêng. */
const PAGE_WAIT_MS = 2500;

async function page(e) {
  const net = fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(VERSION).then((c) => c.put("/", copy)));
    }
    return res;
  });
  // Bản mới về muộn vẫn được lưu cho lần mở sau.
  e.waitUntil(net.catch(() => undefined));
  const late = new Promise((r) => setTimeout(r, PAGE_WAIT_MS));
  const quick = await Promise.race([net, late]).catch(() => undefined);
  if (quick && quick.status < 500) return quick;
  return (await caches.match("/")) ?? net;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Trang tĩnh riêng (rieng-tu.html) để trình duyệt tự tải, kẻo bị lưu nhầm thành khung game.
  if (req.mode === "navigate" && url.pathname.endsWith(".html")) return;

  if (req.mode === "navigate") {
    e.respondWith(page(e));
    return;
  }

  // Tệp có hash trong tên không bao giờ đổi nội dung: lấy cache trước.
  if (isHashed(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit ?? fetch(req).then((res) => save(req, res))));
    return;
  }

  // Hình, tiếng kèm hash nội dung: đã có thì không hỏi máy chủ nữa.
  if (isMedia(url.pathname) && url.searchParams.has("v")) {
    e.respondWith(
      caches.match(req).then((hit) => hit ?? fetch(req).then((res) => saveVersion(req, res))),
    );
    return;
  }

  // Ảnh, âm thanh không có hash và có thể được sửa tại chỗ (atlas.png...): lấy mạng trước
  // để luôn có bản mới, chỉ dùng cache khi mất mạng.
  if (isMedia(url.pathname)) {
    e.respondWith(
      fetch(req)
        .then((res) => save(req, res))
        .catch(() => caches.match(req).then((r) => r ?? Response.error())),
    );
  }
});
