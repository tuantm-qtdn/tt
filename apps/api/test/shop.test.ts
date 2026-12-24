import { CHESTS, chestPrice, GAME_DATA, type Zone } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const zone = GAME_DATA.zones[0] as Zone;
const price = (id: string, times: number) => {
  const c = CHESTS.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return chestPrice(c, zone, times);
};

describe.skipIf(!DATABASE_URL)("Bảo Các qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const open = (chestId: string, times: number) => call("POST", "/shop/open", { chestId, times });
  const code = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const stones = async () => (await state()).currencies["linh-thach"];
  const give = (n: number) => call("POST", "/dev/grant", { currencies: { "linh-thach": n } });

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("thiếu linh thạch thì báo lỗi, không trừ và không cho đồ", async () => {
    await give(price("trang-bi", 1) - 1);
    expect(code(await open("trang-bi", 1))).toBe("NOT_ENOUGH_CURRENCY");
    expect(await stones()).toBe(price("trang-bi", 1) - 1);
    expect((await call("GET", "/inventory")).json().data).toEqual([]);
  });

  it("rương lạ hoặc số lượng lạ thì từ chối", async () => {
    await give(1_000_000);
    expect(code(await open("vang", 1))).toBe("BAD_REQUEST");
    expect(code(await open("duoc", 7))).toBe("BAD_REQUEST");
    expect(code(await open("duoc", -1))).toBe("BAD_REQUEST");
    expect(await stones()).toBe(1_000_000);
  });

  it("trừ đúng giá, đồ vào túi và kho chồng", async () => {
    await give(1_000_000);
    const gear = (await open("trang-bi", 10)).json().data;
    expect(gear.cost).toBe(price("trang-bi", 10));
    const bag = (await call("GET", "/inventory")).json().data as { id: string }[];
    expect(bag.map((i) => i.id).sort()).toEqual(gear.items.map((i: { id: string }) => i.id).sort());
    const herbs = (await open("duoc", 10)).json().data;
    const p = await state();
    expect(p.currencies["linh-thach"]).toBe(1_000_000 - gear.cost - herbs.cost);
    for (const s of herbs.stacks) expect(p.stacks).toContainEqual(expect.objectContaining(s));
  });

  it("bấm hai lần cùng lúc khi chỉ đủ tiền một lần thì chỉ mở được một", async () => {
    await give(price("bi-tich", 1));
    const rs = await Promise.all([open("bi-tich", 1), open("bi-tich", 1)]);
    expect(rs.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(await stones()).toBe(0);
  });

  it("ghi vào Nhật ký", async () => {
    const log = (await call("GET", "/journal")).json().data as { type: string }[];
    expect(log.filter((e) => e.type === "shop.opened")).toHaveLength(3);
  });
});
