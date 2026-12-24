import {
  GAME_DATA,
  Rng,
  type RunResult,
  computeRunRewards,
  rewardSeed,
  scrollCode,
} from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, currencies } from "../src/db/schema.ts";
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
    });
    const s = await state();
    expect(s.techniques).toHaveLength(1);
    expect(
      s.stacks.find((x: { code: string }) => x.code === scrollCode("hau-tho-quyet")),
    ).toBeUndefined();
  });

  it("chưa đủ cảnh giới thì không học được", async () => {
    await scroll("canh-kim-quyet", "thien");
    expect(code(await learn("canh-kim-quyet", "thien"))).toBe("REALM_TOO_LOW");
    // Bí tịch vẫn còn.
    expect(
      (await state()).stacks.some((x: { code: string }) => x.code === scrollCode("canh-kim-quyet")),
    ).toBe(true);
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
    expect(r).toMatchObject({ technique: { layer: 2 }, cost: 40 });
    expect((await state()).currencies["ngo-dao"]).toBe(100000 - 40);
    for (let i = 0; i < 7; i++) await call("POST", "/techniques/hau-tho-quyet/upgrade");
    expect(code(await call("POST", "/techniques/hau-tho-quyet/upgrade"))).toBe("MAX_LAYER");
    expect(code(await call("POST", "/techniques/canh-kim-quyet/upgrade"))).toBe(
      "TECHNIQUE_NOT_LEARNED",
    );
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

  it("vào trận: công pháp và bí thuật đã lắp nằm trong cấu hình; tâm pháp tăng tu vi sau trận", async () => {
    await scroll("ly-hoa-kiem-tam", "pham");
    await learn("ly-hoa-kiem-tam", "pham");
    await call("POST", "/techniques/ly-hoa-kiem-tam/equip", KIEM);
    await call("POST", "/techniques/hau-tho-quyet/equip", KIEM);
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect(run.stats.secrets).toContainEqual({ kind: "passive", passive: "kiem-tam", level: 1 });
    expect(run.stats.expPct).toBeGreaterThan(0);
    expect(run.stats.elementDamage.hoa).toBeGreaterThan(0);

    const root = (await state()).spiritRoot.elements.length;
    const zone = GAME_DATA.zones.find((z) => z.id === "thanh-van-son")!;
    const plain = computeRunRewards(Rng.fromSeed(rewardSeed(run.seed)), victory, {
      zone,
      spiritRootElements: root,
      cultivationBonus: 0,
      luck: run.stats.mods.luck ?? 0,
    });
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    expect(out.rewards.cultivationExp).toBeGreaterThan(plain.cultivationExp);
    // Boss chắc rơi một bí tịch.
    expect(out.stacks.some((s: { code: string }) => s.code.startsWith("bi-tich-"))).toBe(true);
  });
});
