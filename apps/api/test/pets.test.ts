import { PET_EGG, type PetView, spareCode } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const FOX = "thanh-linh-ho";

describe.skipIf(!DATABASE_URL)("Linh sủng qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const code = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const pet = async (id: string): Promise<PetView | undefined> =>
    (await state()).pets.find((p: PetView) => p.id === id);
  const stack = async (c: string, quality = "pham"): Promise<number> =>
    (await state()).stacks.find(
      (s: { code: string; quality: string }) => s.code === c && s.quality === quality,
    )?.qty ?? 0;
  const give = (stacks: { code: string; quality: string; qty: number }[]) =>
    call("POST", "/dev/grant", { stacks });

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("hồ sơ mới có sẵn Thanh Linh Hồ đi theo", async () => {
    expect((await state()).pets).toEqual([{ id: FOX, quality: "pham", exp: 0, slot: 1 }]);
  });

  it("chưa đủ điều kiện thì không kết khế ước được", async () => {
    expect(code(await call("POST", "/pets/kim-loi-thu/claim"))).toBe("UNLOCK_NOT_MET");
    expect(code(await call("POST", `/pets/${FOX}/claim`))).toBe("PET_OWNED");
    expect(code(await call("POST", "/pets/kim-loi-thu/equip", { slot: 1 }))).toBe("PET_NOT_OWNED");
  });

  it("ấp trứng: con mới vào danh sách, con trùng vào kho, không mất con nào", async () => {
    expect(code(await call("POST", "/pets/hatch", { quality: "pham" }))).toBe("NO_EGG");
    await give([{ code: PET_EGG, quality: "pham", qty: 40 }]);
    const r = (await call("POST", "/pets/hatch", { quality: "pham", times: 40 })).json().data;
    expect(r.hatched).toHaveLength(40);
    const s = await state();
    const fresh = r.hatched.filter((h: { isNew: boolean }) => h.isNew).length;
    const spares = s.stacks
      .filter((x: { code: string }) => x.code.startsWith("linh-sung-"))
      .reduce((n: number, x: { qty: number }) => n + x.qty, 0);
    expect(s.pets).toHaveLength(1 + fresh);
    expect(spares).toBe(40 - fresh);
    expect(await stack(PET_EGG)).toBe(0);
  });

  it("dung hợp: hai con trùng cùng con đang nuôi lên một phẩm", async () => {
    const before = await stack(spareCode(FOX));
    await give([{ code: spareCode(FOX), quality: "pham", qty: 5 }]);
    expect((await call("POST", `/pets/${FOX}/fuse`, { quality: "pham" })).json().data.to).toBe(
      "linh",
    );
    expect((await pet(FOX))?.quality).toBe("linh");
    expect(await stack(spareCode(FOX))).toBe(before + 3);
    // Con trùng phẩm thấp ghép với nhau thành con trùng phẩm trên.
    await call("POST", `/pets/${FOX}/fuse`, { quality: "pham" });
    expect(await stack(spareCode(FOX))).toBe(before);
    expect(await stack(spareCode(FOX), "linh")).toBe(1);
    expect(code(await call("POST", `/pets/${FOX}/fuse`, { quality: "linh" }))).toBe(
      "NOT_ENOUGH_COPIES",
    );
  });

  it("cho ăn trừ linh thạch, thiếu tiền thì không mất thức ăn", async () => {
    await give([{ code: "linh-chi", quality: "pham", qty: 30 }]);
    const food = { code: "linh-chi", quality: "pham", qty: 10 };
    expect(code(await call("POST", `/pets/${FOX}/feed`, food))).toBe("NOT_ENOUGH_CURRENCY");
    expect(await stack("linh-chi")).toBe(30);
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 1000 } });
    const r = (await call("POST", `/pets/${FOX}/feed`, food)).json().data;
    expect(r).toEqual({ used: 10, exp: 70, stones: 140, level: 3 });
    expect((await state()).currencies["linh-thach"]).toBe(860);
    expect(await stack("linh-chi")).toBe(20);
    expect(code(await call("POST", `/pets/${FOX}/feed`, { ...food, code: "lo-dan" }))).toBe(
      "BAD_REQUEST",
    );
  });

  it("đổi con đang theo thì hai con đổi chỗ; vào trận chụp đúng con", async () => {
    const other = (await state()).pets.find((p: PetView) => p.id !== FOX).id;
    await call("POST", `/pets/${other}/equip`, { slot: 2 });
    await call("POST", `/pets/${other}/equip`, { slot: 1 });
    expect((await pet(FOX))?.slot).toBe(2);
    expect((await pet(other))?.slot).toBe(1);
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect(run.stats.pets).toEqual([{ id: other, quality: "pham", level: 1 }]);
    await call("POST", `/runs/${run.id}/abandon`);
    await call("POST", `/pets/${other}/equip`, { slot: null });
    expect((await pet(other))?.slot).toBeNull();
  });

  it("xuất rồi nhập lại save giữ nguyên linh sủng", async () => {
    const before = (await state()).pets;
    const save = (await call("GET", "/export")).json().data;
    await call("POST", `/pets/${FOX}/equip`, { slot: null });
    expect((await call("POST", "/import", save)).statusCode).toBe(200);
    expect((await state()).pets).toEqual(before);
  });
});
