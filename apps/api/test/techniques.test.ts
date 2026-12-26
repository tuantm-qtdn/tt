import {
  GAME_DATA,
  Rng,
  type RunResult,
  computeRunRewards,
  scrollCode,
  techniqueMasteryFor,
} from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, currencies, runs, techniques } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const victory: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 3800,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 0,
  level: 42,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: { "ngu-kiem": 500000 },
};

describe.skipIf(!DATABASE_URL)("công pháp qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const scroll = (techniqueId: string, quality: string, qty = 1) =>
    call("POST", "/dev/grant", { stacks: [{ code: scrollCode(techniqueId), quality, qty }] });
  const learn = (techniqueId: string, quality: string) =>
    call("POST", "/techniques/learn", { techniqueId, quality });
  const KIEM = { characterId: "kiem-tu" };
  const code = (res: { json: () => { error?: { code: string } } }) => res.json().error?.code;

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("học cần bí tịch và tiêu bí tịch", async () => {
    expect(code(await learn("hau-tho-quyet", "pham"))).toBe("NO_SCROLL");
    await scroll("hau-tho-quyet", "pham");
    const res = (await learn("hau-tho-quyet", "pham")).json().data;
    expect(res.technique).toEqual({
      techniqueId: "hau-tho-quyet",
      quality: "pham",
      layer: 1,
      mastery: 0,
      rank: 0,
      path: null,
    });
    const s = await state();
    expect(s.techniques).toHaveLength(1);
    expect(
      s.stacks.find((x: { code: string }) => x.code === scrollCode("hau-tho-quyet")),
    ).toBeUndefined();
  });

  it("phẩm cao học được ngay, không đòi cảnh giới", async () => {
    await scroll("ly-hoa-chan-kinh", "thien");
    const res = (await learn("ly-hoa-chan-kinh", "thien")).json().data;
    expect(res.technique).toMatchObject({ quality: "thien", layer: 1 });
  });

  it("học lại phẩm cao hơn thì nâng phẩm, phẩm thấp hơn thì báo đã học", async () => {
    await scroll("hau-tho-quyet", "pham");
    expect(code(await learn("hau-tho-quyet", "pham"))).toBe("TECHNIQUE_KNOWN");
    await scroll("hau-tho-quyet", "linh");
    await database.db.update(characters).set({ realmLevel: 4 });
    const up = (await learn("hau-tho-quyet", "linh")).json().data;
    expect(up.technique).toMatchObject({ quality: "linh", layer: 1 });
  });

  it("lên tầng tốn Ngộ đạo điểm, thiếu thì báo lỗi, tối đa tầng 9", async () => {
    await database.db.update(currencies).set({ amount: "0" });
    expect(code(await call("POST", "/techniques/hau-tho-quyet/upgrade"))).toBe(
      "NOT_ENOUGH_CURRENCY",
    );
    await call("POST", "/dev/grant", { currencies: { "ngo-dao": 100000 } });
    const r = (await call("POST", "/techniques/hau-tho-quyet/upgrade")).json().data;
    expect(r).toMatchObject({ technique: { layer: 2 }, cost: 50 });
    expect((await state()).currencies["ngo-dao"]).toBe(100000 - 50);
    for (let i = 0; i < 7; i++) await call("POST", "/techniques/hau-tho-quyet/upgrade");
    expect(code(await call("POST", "/techniques/hau-tho-quyet/upgrade"))).toBe("MAX_LAYER");
    expect(code(await call("POST", "/techniques/canh-kim-quyet/upgrade"))).toBe(
      "TECHNIQUE_NOT_LEARNED",
    );
  });

  it("đột phá: đủ thuần thục, cảnh giới, tài nguyên; giữ tầng 9, chọn và đổi nhánh", async () => {
    const id = "hau-tho-quyet";
    const go = (path?: string) => call("POST", `/techniques/${id}/breakthrough`, { path });
    const need = techniqueMasteryFor(9, "linh", 0);
    expect(code(await go("a"))).toBe("BREAK_NOT_READY");
    expect(code(await call("POST", `/techniques/${id}/path`, { path: "b" }))).toBe(
      "BREAK_NOT_READY",
    );
    await database.db
      .update(techniques)
      .set({ mastery: need })
      .where(eq(techniques.techniqueId, id));
    expect(code(await go("a"))).toBe("BREAK_NOT_READY");
    await database.db.update(characters).set({ realmLevel: 27 });
    expect(code(await go())).toBe("BAD_REQUEST");
    await call("POST", "/dev/grant", { currencies: { "ngo-dao": 300, "linh-thach": 9_999 } });
    expect(code(await go("a"))).toBe("NOT_ENOUGH_CURRENCY");
    // Thiếu linh thạch thì Ngộ đạo cũng không bị trừ.
    expect((await state()).currencies["ngo-dao"]).toBe(300);
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 16_000 } });
    expect((await go("a")).json().data.technique).toMatchObject({
      layer: 9,
      mastery: 0,
      rank: 1,
      path: "a",
    });
    expect((await state()).currencies).toMatchObject({ "ngo-dao": 100, "linh-thach": 6_000 });
    const swap = await call("POST", `/techniques/${id}/path`, { path: "b" });
    expect(swap.json().data.technique).toMatchObject({ rank: 1, path: "b" });
    expect((await state()).currencies["linh-thach"]).toBe(1_000);
    expect(code(await go())).toBe("BREAK_NOT_READY");
    await database.db.update(characters).set({ realmLevel: 4 });
  });

  it("không lắp quá số ô mỗi loại", async () => {
    for (const id of [
      "kim-phong-kiem-quyet",
      "van-moc-sinh-sat",
      "huyen-thuy-chan-quyet",
      "phan-thien-hoa-dien",
    ]) {
      await scroll(id, "pham");
      await learn(id, "pham");
    }
    for (const id of ["kim-phong-kiem-quyet", "van-moc-sinh-sat", "huyen-thuy-chan-quyet"])
      expect((await call("POST", `/techniques/${id}/equip`, KIEM)).statusCode).toBe(200);
    expect(code(await call("POST", "/techniques/phan-thien-hoa-dien/equip", KIEM))).toBe(
      "SLOT_FULL",
    );
    await call("POST", "/techniques/van-moc-sinh-sat/unequip", KIEM);
    expect((await call("POST", "/techniques/phan-thien-hoa-dien/equip", KIEM)).statusCode).toBe(
      200,
    );
    // Hỏa pháp tu lắp riêng, không đụng ô của Kiếm tu.
    const hoa = { characterId: "hoa-phap-tu" };
    expect((await call("POST", "/techniques/van-moc-sinh-sat/equip", hoa)).statusCode).toBe(200);
    const list = (await state()).characters as { id: string; techniques: string[] }[];
    expect(list.find((c) => c.id === "hoa-phap-tu")?.techniques).toEqual(["van-moc-sinh-sat"]);
    expect(list.find((c) => c.id === "kiem-tu")?.techniques).toHaveLength(3);
    // Lắp lại món đã lắp không tính thêm ô.
    expect((await call("POST", "/techniques/phan-thien-hoa-dien/equip", KIEM)).statusCode).toBe(
      200,
    );
  });

  it("đặt chủ tu; cuốn cùng loại một ô thì thay luôn", async () => {
    const worn = async () =>
      ((await state()).characters as { id: string; techniques: string[] }[]).find(
        (c) => c.id === "kiem-tu",
      )?.techniques;
    expect((await call("POST", "/techniques/phan-thien-hoa-dien/main", KIEM)).statusCode).toBe(200);
    expect((await worn())?.[0]).toBe("phan-thien-hoa-dien");
    expect((await call("POST", "/techniques/van-moc-sinh-sat/main", KIEM)).statusCode).toBe(400);
    // Thay tại chỗ: cuốn mới vào đúng ô của cuốn cũ, các ô khác giữ nguyên.
    const before = (await worn())!;
    const swap = (id: string, replace: string) =>
      call("POST", `/techniques/${id}/equip`, { ...KIEM, replace });
    await swap("van-moc-sinh-sat", "phan-thien-hoa-dien");
    expect(await worn()).toEqual(["van-moc-sinh-sat", ...before.slice(1)]);
    await swap("phan-thien-hoa-dien", "van-moc-sinh-sat");
    expect(await worn()).toEqual(before);
    await scroll("canh-kim-quyet", "pham");
    await learn("canh-kim-quyet", "pham");
    // Khác loại thì không thay được: vẫn đủ ba cuốn Công kích.
    await swap("canh-kim-quyet", "phan-thien-hoa-dien");
    expect(await worn()).toEqual([...before, "canh-kim-quyet"]);
    await call("POST", "/techniques/canh-kim-quyet/equip", KIEM);
    await call("POST", "/techniques/hau-tho-quyet/equip", KIEM);
    expect(await worn()).toContain("hau-tho-quyet");
    expect(await worn()).not.toContain("canh-kim-quyet");
  });

  it("vào trận: công pháp và bí thuật đã lắp nằm trong cấu hình; tâm pháp tăng tu vi sau trận", async () => {
    await scroll("ly-hoa-kiem-tam", "pham");
    await learn("ly-hoa-kiem-tam", "pham");
    await call("POST", "/techniques/ly-hoa-kiem-tam/equip", KIEM);
    await call("POST", "/techniques/hau-tho-quyet/equip", KIEM);
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect(run.stats.secrets).toContainEqual({ kind: "passive", passive: "kiem-tam", level: 1 });
    expect(run.stats.startSkills).toEqual([{ id: "liet-diem-phan-thien", level: 1 }]);
    expect(run.stats.poolSkills).toHaveLength(2);
    expect(run.stats.expPct).toBeGreaterThan(0);
    expect(run.stats.elementDamage.hoa).toBeGreaterThan(0);

    const root = (await state()).characters.find((c: { id: string }) => c.id === "kiem-tu")
      .spiritRoot.elements.length;
    const zone = GAME_DATA.zones.find((z) => z.id === "thanh-van-son")!;
    const [row] = await database.db.select().from(runs).where(eq(runs.id, run.id));
    const plain = computeRunRewards(Rng.fromSeed(row!.rewardSeed), victory, {
      zone,
      spiritRootElements: root,
      cultivationBonus: 0,
      luck: run.stats.mods.luck ?? 0,
    });
    await database.db
      .update(techniques)
      .set({ mastery: 200 })
      .where(eq(techniques.techniqueId, "phan-thien-hoa-dien"));
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    expect(out.rewards.cultivationExp).toBeGreaterThan(plain.cultivationExp);
    // 16 phút và thắng: 210 điểm, cộng 200 đã tích là đủ lên tầng 2 của Phàm phẩm.
    expect(out.masteryGain).toBe(210);
    expect(out.techniques).toContainEqual({
      techniqueId: "phan-thien-hoa-dien",
      layerBefore: 1,
      layerAfter: 2,
      full: false,
    });
    const known = (await state()).techniques as { techniqueId: string }[];
    expect(known.find((t) => t.techniqueId === "phan-thien-hoa-dien")).toMatchObject({
      layer: 2,
      mastery: 10,
    });
    expect(known.find((t) => t.techniqueId === "van-moc-sinh-sat")).toMatchObject({
      layer: 1,
      mastery: 0,
    });
    // Boss chắc rơi một bí tịch.
    expect(out.stacks.some((s: { code: string }) => s.code.startsWith("bi-tich-"))).toBe(true);
  });
});
