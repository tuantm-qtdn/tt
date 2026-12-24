import { describe, expect, it } from "vitest";
import { buildServer } from "../src/server.ts";

describe("GET /health", () => {
  it("trả 200 khi database trả lời", async () => {
    const app = buildServer({ pingDb: async () => {} });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, data: { status: "ok", db: "up" } });
  });

  it("trả 503 khi database không trả lời", async () => {
    const app = buildServer({
      pingDb: async () => {
        throw new Error("down");
      },
    });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ ok: false, error: { code: "DB_UNAVAILABLE" } });
  });

  it("log không ghi phần sau dấu ? của địa chỉ", async () => {
    let log = "";
    const app = buildServer({
      pingDb: async () => {},
      logger: true,
      logStream: { write: (line) => void (log += line) },
    });
    await app.inject({ method: "GET", url: "/health?code=bi-mat" });
    expect(log).toContain('"url":"/health"');
    expect(log).not.toContain("bi-mat");
  });
});
