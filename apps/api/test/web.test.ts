import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildServer } from "../src/server.ts";

describe("phục vụ web", () => {
  let webRoot: string;
  const get = (url: string, accept = "text/html") =>
    buildServer({ pingDb: async () => {}, webRoot }).inject({
      method: "GET",
      url,
      headers: { accept },
    });

  beforeAll(() => {
    webRoot = mkdtempSync(join(tmpdir(), "tt-web-"));
    mkdirSync(join(webRoot, "assets"));
    writeFileSync(join(webRoot, "index.html"), "<title>Tu Tiên</title>");
    writeFileSync(join(webRoot, "assets", "app-abc123.js"), "1;");
    mkdirSync(join(webRoot, "sprites"));
    writeFileSync(join(webRoot, "sprites", "items.png"), "png");
    mkdirSync(join(webRoot, ".well-known"));
    writeFileSync(join(webRoot, ".well-known", "assetlinks.json"), "[]");
    writeFileSync(join(webRoot, "asset-versions.json"), '{"sprites/items.png":"aaaa1111"}');
  });
  afterAll(() => rmSync(webRoot, { recursive: true, force: true }));

  it.each(["/", "/run", "/run?dev"])("%s trả index.html và không cache", async (url) => {
    const res = await get(url);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("Tu Tiên");
    expect(res.headers["cache-control"]).toBe("no-cache");
  });

  it("file có hash được cache lâu", async () => {
    const res = await get("/assets/app-abc123.js", "*/*");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toContain("immutable");
  });

  it("hình chỉ được cache lâu khi ?v= đúng với file đang có", async () => {
    const cache = async (url: string) => (await get(url, "*/*")).headers["cache-control"];
    expect(await cache("/sprites/items.png?v=aaaa1111")).toContain("immutable");
    expect(await cache("/sprites/items.png?v=bbbb2222")).toBe("no-cache");
    expect(await cache("/sprites/items.png")).toBe("no-cache");
  });

  it("assetlinks.json trả JSON, để app Android ẩn thanh địa chỉ", async () => {
    const res = await get("/.well-known/assetlinks.json", "*/*");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("application/json");
  });

  it("API không tồn tại và file thiếu trả 404 dạng JSON", async () => {
    for (const res of [await get("/api/nope"), await get("/assets/nope.js", "*/*")]) {
      expect(res.statusCode).toBe(404);
      expect(res.json()).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    }
  });

  it("/health vẫn là của API", async () => {
    expect((await get("/health")).json()).toMatchObject({ ok: true });
  });
});
