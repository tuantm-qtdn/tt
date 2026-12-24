import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { metaUpgrades, players } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

describe.skipIf(!DATABASE_URL)("Linh mạch qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const up = (nodeId: string) => call("POST", "/meta/upgrade", { nodeId });
  const code = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;
  const state = async () => (await call("GET", "/state")).json().data.player;

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("thiếu linh thạch thì báo lỗi", async () => {
    expect(code(await up("linh-mach-goc"))).toBe("NOT_ENOUGH_CURRENCY");
  });

  it("không mua được nút khi chưa mở nút trước", async () => {
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 100000 } });
    expect(code(await up("lam-moi"))).toBe("META_LOCKED");
  });

  it("mua trừ linh thạch, lên cấp, tối đa thì META_MAX", async () => {
    const r = (await up("linh-mach-goc")).json().data;
    expect(r).toEqual({ nodeId: "linh-mach-goc", level: 1, cost: 200 });
    expect((await state()).currencies["linh-thach"]).toBe(100000 - 200);
    for (let i = 0; i < 4; i++) await up("linh-mach-goc");
    expect(code(await up("linh-mach-goc"))).toBe("META_MAX");
    expect((await state()).meta).toMatchObject([{ nodeId: "linh-mach-goc", level: 5 }]);
  });

  it("tác dụng ngay vào trận kế tiếp", async () => {
    await up("tu-linh-khi");
    await up("than-tuc");
    await up("lam-moi");
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect(run.stats.extraRerolls).toBe(1);
    expect(run.stats.mods.magnet).toBeGreaterThanOrEqual(8);
    expect(run.stats.maxHp).toBeGreaterThanOrEqual(150);
  });

  it("tẩy tủy hoàn đủ linh thạch, xóa mọi nút; làm lại lần nữa thì không hoàn gì", async () => {
    const run = (await call("GET", "/state")).json().data.player.activeRun;
    if (run) await call("POST", `/runs/${run.id}/abandon`);
    const before = await state();
    const r = (await call("POST", "/meta/reset")).json().data;
    expect(r.refunded).toBeGreaterThan(0);
    const after = await state();
    expect(after.meta).toEqual([]);
    expect(after.currencies["linh-thach"]).toBe(100000);
    expect(after.currencies["linh-thach"]).toBe(before.currencies["linh-thach"] + r.refunded);
    expect((await call("POST", "/meta/reset")).json().data.refunded).toBe(0);
  });

  it("cấp mua từ trước khi tăng giá thì hoàn đúng giá cũ", async () => {
    const [p] = await database.db.select().from(players);
    await database.db
      .insert(metaUpgrades)
      .values({ playerId: p!.id, nodeId: "linh-mach-goc", level: 2 });
    const { cost } = (await up("linh-mach-goc")).json().data;
    expect((await call("POST", "/meta/reset")).json().data.refunded).toBe(100 + 160 + cost);
  });
});
