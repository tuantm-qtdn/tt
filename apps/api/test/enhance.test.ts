import { Rng, enhanceFailChance, generateItem } from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { currencies, items, players } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

describe.skipIf(!DATABASE_URL)("cường hóa và phân giải qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  let playerId = "";
  const give = async (quality: "pham" | "linh" | "huyen" | "dia", extra: object = {}) => {
    const g = generateItem(Rng.fromSeed(`${quality}-${Math.random()}`), {
      quality,
      itemLevel: 0,
      slot: "weapon",
    });
    const [row] = await database.db
      .insert(items)
      .values({ playerId, ...g, ...extra })
      .returning();
    return row!.id;
  };
  const money = async () => (await call("GET", "/state")).json().data.player.currencies;
  const setMoney = (tinh: number, linh: number) =>
    Promise.all([
      database.db
        .update(currencies)
        .set({ amount: String(tinh) })
        .where(eq(currencies.code, "tinh-thiet")),
      database.db
        .update(currencies)
        .set({ amount: String(linh) })
        .where(eq(currencies.code, "linh-thach")),
    ]);

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
    playerId = (await database.db.select().from(players))[0]!.id;
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("thiếu nguyên liệu thì NOT_ENOUGH_CURRENCY", async () => {
    const id = await give("pham");
    const res = await call("POST", `/items/${id}/enhance`);
    expect(res.json()).toMatchObject({ error: { code: "NOT_ENOUGH_CURRENCY" } });
  });

  it("cường hóa trừ đúng nguyên liệu, lên cấp", async () => {
    await setMoney(100, 5000);
    const id = await give("pham");
    const res = (await call("POST", `/items/${id}/enhance`)).json().data;
    expect(res).toMatchObject({
      success: true,
      item: { enhanceLevel: 1 },
      cost: { tinhThiet: 1, linhThach: 20 },
    });
    expect(await money()).toMatchObject({ "tinh-thiet": 99, "linh-thach": 4980 });
  });

  it("từ +10 thất bại với seed cố định: mất nguyên liệu, không mất đồ", async () => {
    await setMoney(1000, 100000);
    const id = await give("pham", { enhanceLevel: 15 });
    let seed: string;
    for (let i = 0; ; i++)
      if (Rng.fromSeed(`fail-${i}`).chance(enhanceFailChance(15))) {
        seed = `fail-${i}`;
        break;
      }
    call.nextSeed(seed);
    const res = (await call("POST", `/items/${id}/enhance`)).json().data;
    expect(res).toMatchObject({ success: false, item: { id, enhanceLevel: 15 } });
    expect(await money()).toMatchObject({ "tinh-thiet": 1000 - 16, "linh-thach": 100000 - 320 });
  });

  it("đồ khóa không cường hóa hay phân giải được", async () => {
    const id = await give("linh", { locked: true });
    expect((await call("POST", `/items/${id}/enhance`)).json()).toMatchObject({
      error: { code: "ITEM_LOCKED" },
    });
    expect((await call("POST", "/items/salvage", { ids: [id] })).json()).toMatchObject({
      error: { code: "ITEM_LOCKED" },
    });
  });

  it("phân giải theo id ra Tinh thiết; đồ đang mặc thì báo lỗi", async () => {
    await setMoney(0, 0);
    const a = await give("huyen");
    const res = (await call("POST", "/items/salvage", { ids: [a] })).json().data;
    expect(res).toEqual({ salvaged: 1, tinhThiet: 4 });
    expect((await money())["tinh-thiet"]).toBe(4);
    const worn = await give("pham");
    await call("POST", "/characters/kiem-tu/equip", { itemId: worn });
    expect((await call("POST", "/items/salvage", { ids: [worn] })).json()).toMatchObject({
      error: { code: "ITEM_EQUIPPED" },
    });
  });

  it("phân giải hàng loạt dưới một phẩm bỏ qua đồ khóa và đồ đang mặc", async () => {
    await database.db.delete(items);
    await setMoney(0, 0);
    await give("pham");
    await give("pham");
    await give("linh");
    await give("huyen");
    await give("pham", { locked: true });
    const worn = await give("pham");
    await call("POST", "/characters/kiem-tu/equip", { itemId: worn });
    const res = (await call("POST", "/items/salvage", { belowQuality: "huyen" })).json().data;
    expect(res).toEqual({ salvaged: 3, tinhThiet: 1 + 1 + 2 });
    const left = (await call("GET", "/inventory")).json().data;
    expect(left).toHaveLength(3);
    expect((await call("POST", "/items/salvage", {})).statusCode).toBe(400);
  });
});
