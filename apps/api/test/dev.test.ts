import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadEnv } from "../src/env.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

describe.skipIf(!DATABASE_URL)("POST /dev/grant", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let dev: Awaited<ReturnType<typeof loggedInClient>>;
  let prod: Awaited<ReturnType<typeof loggedInClient>>;

  beforeAll(async () => {
    database = await freshDatabase();
    dev = await loggedInClient(database.db, { devRoutes: true });
    prod = await loggedInClient(database.db);
    await dev("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("ở development sinh đồ theo yêu cầu và đặt số dư tài nguyên", async () => {
    const res = await dev("POST", "/dev/grant", {
      items: { count: 3, quality: "dia", slot: "weapon", itemLevel: 10 },
      currencies: { "tinh-thiet": 999, "linh-thach": 5000 },
    });
    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data.items).toHaveLength(3);
    for (const it of data.items)
      expect(it).toMatchObject({ quality: "dia", slot: "weapon", itemLevel: 10 });
    expect(data.currencies).toMatchObject({ "tinh-thiet": 999, "linh-thach": 5000 });
    const inv = (await dev("GET", "/inventory")).json().data;
    expect(inv).toHaveLength(3);
  });

  it("theo mẫu cụ thể; mẫu không có thì 400", async () => {
    const ok = (
      await dev("POST", "/dev/grant", { items: { templateId: "hong-lo", quality: "than" } })
    ).json();
    expect(ok.data.items[0]).toMatchObject({ templateId: "hong-lo", quality: "than" });
    const bad = await dev("POST", "/dev/grant", { items: { templateId: "khong-co" } });
    expect(bad.statusCode).toBe(400);
    expect((await dev("POST", "/dev/grant", {})).statusCode).toBe(400);
  });

  it("đồ có hệ giữ nguyên hệ khi mặc và cộng công cho tu sĩ cùng hệ", async () => {
    const atk = async (element?: string) => {
      const grant = await dev("POST", "/dev/grant", {
        items: {
          templateId: "hong-lo",
          quality: "pham",
          itemLevel: 1,
          ...(element && { element }),
        },
      });
      const { id } = grant.json().data.items[0];
      await dev("POST", "/characters/kiem-tu/equip", { itemId: id });
      const worn = (await dev("GET", "/inventory"))
        .json()
        .data.find((i: { id: string }) => i.id === id);
      expect(worn).toMatchObject({ equippedBy: "kiem-tu", element: element ?? null });
      const run = (
        await dev("POST", "/runs", { characterId: "kiem-tu", zoneId: "thanh-van-son" })
      ).json();
      await dev("POST", `/runs/${run.data.id}/abandon`, {});
      return run.data.stats.atk;
    };
    const plain = await atk();
    expect(await atk("hoa")).toBe(plain);
    expect(await atk("kim")).toBeGreaterThan(plain);
  });

  it("vẫn cần đăng nhập", async () => {
    const { buildServer } = await import("../src/server.ts");
    const app = buildServer({
      pingDb: async () => {},
      api: {
        db: database.db,
        auth: null,
        secureCookie: false,
        now: Date.now,
        seed: () => "s",
        devRoutes: true,
      },
    });
    const res = await app.inject({ method: "POST", url: "/api/v1/dev/grant", payload: {} });
    expect(res.statusCode).toBe(401);
  });

  it("ở production route không tồn tại", async () => {
    const res = await prod("POST", "/dev/grant", { currencies: { "linh-thach": 1 } });
    expect(res.statusCode).toBe(404);
  });

  it("chỉ NODE_ENV=development mới bật", () => {
    const base = { DATABASE_URL: "postgres://a@b/c" };
    expect(loadEnv({ ...base, NODE_ENV: "production" }).NODE_ENV).toBe("production");
    expect(loadEnv({ ...base, NODE_ENV: "test" }).NODE_ENV).not.toBe("development");
  });
});
