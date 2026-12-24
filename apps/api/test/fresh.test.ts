import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FRESH_HEADER } from "@tt/shared";
import { Auth, SESSION_COOKIE } from "../src/auth.ts";
import { buildServer } from "../src/server.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const PASSWORD = "mat-khau-thu";

describe.skipIf(!DATABASE_URL)("lệnh trả kèm dữ liệu mới", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  let send: (url: string, body: object, fresh?: string) => Promise<Record<string, unknown>>;
  let itemId: string;

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
    const granted = await call("POST", "/dev/grant", { items: { count: 2 } });
    itemId = granted.json().data.items[0].id;

    const app = buildServer({
      pingDb: async () => {},
      api: {
        db: database.db,
        auth: new Auth(PASSWORD),
        secureCookie: false,
        rateLimit: false,
        now: () => Date.now(),
        seed: () => "seed",
      },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { password: PASSWORD },
    });
    const cookie = login.cookies.find((c) => c.name === SESSION_COOKIE)?.value ?? "";
    send = async (url, body, fresh) =>
      (
        await app.inject({
          method: "POST",
          url: `/api/v1${url}`,
          payload: body,
          headers: {
            cookie: `${SESSION_COOKIE}=${cookie}`,
            ...(fresh ? { [FRESH_HEADER]: fresh } : {}),
          },
        })
      ).json();
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("có header thì trả hồ sơ và túi đồ sau khi lệnh đã xong, giống hệt GET", async () => {
    const r = await send(`/items/${itemId}/lock`, { locked: true }, "state,items");
    expect(r.ok).toBe(true);
    expect(r.items).toEqual((await call("GET", "/inventory")).json().data);
    expect(r.state).toEqual((await call("GET", "/state")).json().data);
    expect(
      (r.items as { id: string; locked: boolean }[]).find((i) => i.id === itemId)?.locked,
    ).toBe(true);
  });

  it("chỉ xin hồ sơ thì không kèm túi đồ; không có header thì như cũ", async () => {
    const some = await send(`/items/${itemId}/lock`, { locked: false }, "state");
    expect(some).toHaveProperty("state");
    expect(some).not.toHaveProperty("items");
    expect(Object.keys(await send(`/items/${itemId}/lock`, { locked: true })).sort()).toEqual([
      "data",
      "ok",
    ]);
  });

  it("lệnh lỗi thì chỉ trả lỗi", async () => {
    const r = await send(
      "/items/00000000-0000-4000-8000-000000000000/lock",
      { locked: true },
      "state,items",
    );
    expect(r.ok).toBe(false);
    expect(r).not.toHaveProperty("state");
  });
});
