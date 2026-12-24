import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const manifest = JSON.parse(
  readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"),
) as { display: string; orientation: string; icons: { sizes: string; purpose?: string }[] };

describe("PWA", () => {
  it("manifest đủ điều kiện cài: standalone, dọc, có icon 192, 512 và maskable", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("portrait");
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons.some((i) => i.purpose === "maskable")).toBe(true);
  });
  it("service worker không cache /api", () => {
    const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(sw).toContain('url.pathname.startsWith("/api/")');
  });
  it("hình và tiếng chỉ lấy cache trước khi địa chỉ có hash, và chỉ lưu khi máy chủ xác nhận", () => {
    const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(sw).toContain('isMedia(url.pathname) && url.searchParams.has("v")');
    expect(sw).toContain('includes("immutable")');
  });
  it("tệp /assets có hash được lấy cache trước", () => {
    const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(sw).toMatch(/const isHashed = \(p\) => p\.startsWith\("\/assets\/"\);/);
    expect(sw).not.toContain('"tt-v1"');
  });
  it("trang chờ máy chủ có hạn, quá hạn thì mở bản đã lưu", () => {
    const sw = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
    expect(sw).toContain("Promise.race([net, late])");
  });
  it("app mở từ màn hình chính iPhone chừa thêm 30 px dưới thanh trạng thái, tránh lớp kính mờ", () => {
    const css = readFileSync(new URL("./styles/index.css", import.meta.url), "utf8");
    expect(css).toMatch(
      /-webkit-touch-callout: none[\s\S]*display-mode: standalone[\s\S]*--mep-tren: calc\([\s\S]*min\(30px/,
    );
  });
  it("app mở từ màn hình chính iPhone cao kín màn, không hở dải ở đáy", () => {
    const css = readFileSync(new URL("./styles/index.css", import.meta.url), "utf8");
    expect(css).toContain("min-height: min(100lvh, calc(100% + env(safe-area-inset-top, 0px)));");
  });
});
