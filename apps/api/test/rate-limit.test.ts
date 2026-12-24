import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Auth } from "../src/auth.ts";
import { clientIp, RATE_LIMITS, RateLimiter } from "../src/rate-limit.ts";
import { buildServer } from "../src/server.ts";
import { openSession, signIn } from "../src/services/accounts.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const PASSWORD = "mat-khau-thu";

describe("giới hạn tần suất", () => {
  it("quá mức thì báo số giây phải chờ, hết phút thì mở lại", () => {
    const l = new RateLimiter();
    const t = 1_000_000;
    expect([l.hit("a", 2, t), l.hit("a", 2, t), l.hit("a", 2, t + 10_000)]).toEqual([0, 0, 50]);
    expect(l.hit("b", 2, t)).toBe(0);
    expect(l.hit("a", 2, t + 60_000)).toBe(0);
  });

  it("chỉ tin CF-Connecting-IP khi đứng sau Cloudflare; IPv6 gộp theo /64", () => {
    const req = (ip: string, cf?: string) => ({
      ip,
      headers: { "x-forwarded-for": "9.9.9.9", ...(cf ? { "cf-connecting-ip": cf } : {}) },
    });
    expect(clientIp(req("10.0.0.1", "1.2.3.4"), true)).toBe("1.2.3.4");
    expect(clientIp(req("10.0.0.1", "1.2.3.4"), false)).toBe("10.0.0.1");
    expect(clientIp(req("10.0.0.1"), true)).toBe("10.0.0.1");
    expect(clientIp(req("2001:db8:1:2::1"), false)).toBe("2001:db8:1:2");
    expect(clientIp(req("2001:db8:1:2:a:b:c:d"), false)).toBe("2001:db8:1:2");
    expect(clientIp(req("::1"), false)).toBe("0:0:0:0");
  });
});

describe.skipIf(!DATABASE_URL)("giới hạn tần suất qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let app: ReturnType<typeof buildServer>;
  const now = 1_800_000_000_000;

  beforeAll(async () => {
    database = await freshDatabase();
  });
  afterAll(async () => {
    await database?.drop();
  });
  beforeEach(() => {
    app = buildServer({
      pingDb: async () => {},
      api: {
        db: database.db,
        auth: new Auth(PASSWORD),
        behindCloudflare: true,
        secureCookie: false,
        now: () => now,
        seed: () => "seed",
      },
    });
  });
  const login = (ip: string, password: string) =>
    app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { password },
      headers: { "cf-connecting-ip": ip },
    });

  it("một người sai mật khẩu 5 lần chỉ khóa chính người đó", async () => {
    for (let i = 0; i < 5; i++) expect((await login("1.1.1.1", "sai")).statusCode).toBe(401);
    expect((await login("1.1.1.1", PASSWORD)).statusCode).toBe(429);
    expect((await login("2.2.2.2", PASSWORD)).statusCode).toBe(200);
  });

  it("chặn theo tài khoản, không ảnh hưởng tài khoản khác; việc nặng có mức riêng", async () => {
    const session = async (sub: string) =>
      (await openSession(database.db, await signIn(database.db, { sub, email: null }, now), now))
        .token;
    const [an, binh] = [await session("an"), await session("binh")];
    const get = (token: string, url: string) =>
      app.inject({ method: "GET", url: `/api/v1${url}`, cookies: { tt_session: token } });
    for (let i = 0; i < RATE_LIMITS.heavy; i++) await get(an, "/export");
    // Viết địa chỉ khác đi cũng không lách được.
    const blocked = await get(an, "/%65xport");
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ error: { code: "TOO_MANY_REQUESTS" } });
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    expect((await get(an, "/account")).statusCode).toBe(200);
    expect((await get(binh, "/export")).statusCode).not.toBe(429);

    let last = 200;
    for (let i = 0; i < RATE_LIMITS.account && last === 200; i++)
      last = (await get(an, "/account")).statusCode;
    expect(last).toBe(429);
    expect((await get(binh, "/account")).statusCode).toBe(200);
  });
});
