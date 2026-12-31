import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Auth, SESSION_COOKIE } from "../src/auth.ts";
import { buildServer } from "../src/server.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const PASSWORD = "mat-khau-thu";

describe.skipIf(!DATABASE_URL)("đăng nhập, hồ sơ, trạng thái", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let now = 1_000_000;
  let seedNo = 0;
  let cookie = "";

  const server = (password: string | null = PASSWORD) =>
    buildServer({
      pingDb: async () => {},
      api: {
        db: database.db,
        auth: password ? new Auth(password) : null,
        secureCookie: false,
        now: () => now,
        seed: () => `seed-${++seedNo}`,
      },
    });
  const call = (method: "GET" | "POST", url: string, body?: object, c = cookie) =>
    server().inject({
      method,
      url: `/api/v1${url}`,
      ...(body ? { payload: body } : {}),
      headers: c ? { cookie: `${SESSION_COOKIE}=${c}` } : {},
    });

  beforeAll(async () => {
    database = await freshDatabase();
  });
  afterAll(async () => {
    await database?.drop();
  });
  beforeEach(() => {
    now += 10 * 60_000;
  });

  it("chưa đăng nhập thì 401", async () => {
    for (const [m, u] of [
      ["GET", "/state"],
      ["POST", "/player"],
      ["POST", "/characters/kiem-tu/spirit-root/reroll"],
    ] as const) {
      const res = await call(m, u, { name: "x" }, "");
      expect(res.statusCode).toBe(401);
      expect(res.json()).toMatchObject({ ok: false, error: { code: "UNAUTHORIZED" } });
    }
    expect((await call("GET", "/state", undefined, "123.abc")).statusCode).toBe(401);
  });

  it("sai mật khẩu 401, sai 5 lần thì khóa 1 phút", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await call("POST", "/auth/login", { password: "sai" }, "");
      expect(res.json()).toMatchObject({ error: { code: "WRONG_PASSWORD" } });
    }
    const app = server();
    // Dùng chung một server để giữ bộ đếm.
    for (let i = 0; i < 5; i++)
      await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password: "sai" } });
    const blocked = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { password: PASSWORD },
    });
    expect(blocked.statusCode).toBe(429);
  });

  it("chưa đặt mật khẩu thì đăng nhập trả 503", async () => {
    const res = await server(null).inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { password: PASSWORD },
    });
    expect(res.statusCode).toBe(503);
  });

  it("đăng nhập đúng nhận cookie httpOnly 30 ngày", async () => {
    const res = await call("POST", "/auth/login", { password: PASSWORD }, "");
    expect(res.statusCode).toBe(200);
    const set = res.cookies.find((c) => c.name === SESSION_COOKIE);
    expect(set).toMatchObject({ httpOnly: true, sameSite: "Lax", maxAge: 30 * 24 * 3600 });
    cookie = set?.value ?? "";
    expect((await call("GET", "/state")).json()).toEqual({ ok: true, data: { player: null } });
  });

  it("tạo hồ sơ xong có sẵn Kiếm tu và Hỏa pháp tu", async () => {
    expect((await call("POST", "/player", { name: "  " })).statusCode).toBe(400);
    const res = await call("POST", "/player", { name: "Tuấn" });
    expect(res.statusCode).toBe(201);
    const player = res.json().data.player;
    expect(player).toMatchObject({
      name: "Tuấn",
      version: 0,
      currencies: { "linh-thach": 0, "ngo-dao": 0, "tinh-thiet": 0, "thap-an": 0 },
      zones: [],
    });
    for (const c of player.characters)
      expect(c.spiritRoot?.rerollsLeft ?? null).toBe(c.unlocked ? 3 : null);
    expect(player.characters[0]).toMatchObject({
      realmLevel: 0,
      cultivationExp: 0,
      daoSeeds: [],
      techniques: [],
    });
    const unlocked = player.characters.filter((c: { unlocked: boolean }) => c.unlocked);
    expect(unlocked.map((c: { id: string }) => c.id)).toEqual(["kiem-tu", "hoa-phap-tu"]);
    expect((await call("GET", "/state")).json().data).toEqual(res.json().data);
  });

  it("chỉ có một hồ sơ", async () => {
    const res = await call("POST", "/player", { name: "Người khác" });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: "PLAYER_EXISTS" } });
  });

  it("roll lại linh căn tối đa 3 lần, chỉ đổi của tu sĩ đó", async () => {
    const rootOf = (res: Awaited<ReturnType<typeof call>>, id: string) =>
      res.json().data.player.characters.find((c: { id: string }) => c.id === id).spiritRoot;
    const other = rootOf(await call("GET", "/state"), "hoa-phap-tu");
    for (let left = 2; left >= 0; left--) {
      const res = await call("POST", "/characters/kiem-tu/spirit-root/reroll");
      expect(res.statusCode).toBe(200);
      expect(rootOf(res, "kiem-tu").rerollsLeft).toBe(left);
      expect(rootOf(res, "hoa-phap-tu")).toEqual(other);
    }
    const res = await call("POST", "/characters/kiem-tu/spirit-root/reroll");
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: "NO_SPIRIT_ROOT_REROLLS" } });
    expect((await call("GET", "/state")).json().data.player.version).toBe(3);
  });

  it("tu sĩ chưa mở thì không có linh căn để roll", async () => {
    const res = await call("POST", "/characters/the-tu/spirit-root/reroll");
    expect(res.json()).toMatchObject({ error: { code: "CHARACTER_LOCKED" } });
  });

  it("phiên hết hạn sau 30 ngày", async () => {
    now += 31 * 24 * 3600 * 1000;
    expect((await call("GET", "/state")).statusCode).toBe(401);
  });
});
