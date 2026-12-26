import {
  daoSeedGates,
  GAME_DATA,
  OUTFIT_TIERS,
  outfitLevels,
  outfitWith,
  type RunMode,
  type RunResult,
  shardsFor,
  WARDROBE_RULES,
} from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, currencies, zoneProgress } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const ROBE = "tinh-ha-kiem-bao";
const SWORD = "tram-tinh-kiem";
const CRANE = "hac-minh-kiem";
const { robe: ROBE_LEVEL, weapon: LEGENDARY_LEVEL } = outfitLevels(outfitWith(ROBE)!);
const zoneAt = (tier: number) => GAME_DATA.zones.find((z) => z.tier === tier)!;
/** Giới 7 ở Tâm ma là bậc 8: đủ rơi mảnh đợt đầu và tính Tinh Long, chưa tới Kiếm Luân. */
const ZONE = zoneAt(7);
const FORGE = OUTFIT_TIERS[1].weaponShards;

const victory: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 1500,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 30,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: { "ngu-kiem": 500000, [SWORD]: 1000 },
};

describe.skipIf(!DATABASE_URL)("ngoại trang", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const me = async () => (await state()).characters.find((c: { id: string }) => c.id === "kiem-tu");
  const code = async (url: string, body?: object) => {
    const r = await call("POST", url, body ?? {});
    return r.statusCode === 200 ? 200 : r.json().error.code;
  };
  const set = (v: Partial<typeof characters.$inferInsert>) =>
    database.db.update(characters).set(v).where(eq(characters.characterId, "kiem-tu"));
  const claim = (itemId: string) => code("/characters/kiem-tu/wardrobe/claim", { itemId });
  const wear = (body: object) => code("/characters/kiem-tu/wardrobe", body);

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("hồ sơ mới chưa có gì và không mặc được đồ chưa nhận", async () => {
    expect(await me()).toMatchObject({ wardrobe: { robe: null, weapon: null, owned: [] } });
    expect((await state()).auras).toEqual([]);
    expect(await wear({ robe: ROBE })).toBe("OUTFIT_NOT_OWNED");
    expect(await wear({ weapon: SWORD })).toBe("OUTFIT_NOT_OWNED");
    expect(await wear({ aura: "u-minh" })).toBe("OUTFIT_NOT_OWNED");
  });

  it("pháp y: chưa Kết Đan thì khóa, Kết Đan rồi còn thiếu Đạo tâm thì chưa nhận", async () => {
    const done = GAME_DATA.daoTam.filter((d) => d.characterId === "kiem-tu").slice(0, 3);
    const stamp = Object.fromEntries(done.map((d) => [d.id, "2026-01-01T00:00:00.000Z"]));
    await set({ daoHeart: stamp });
    expect(await claim(ROBE)).toBe("OUTFIT_LOCKED");
    await set({ realmLevel: ROBE_LEVEL, daoHeart: {} });
    expect(await claim(ROBE)).toBe("OUTFIT_NOT_READY");
    await set({ daoHeart: stamp });
    expect(await claim(ROBE)).toBe(200);
    expect((await me()).wardrobe).toMatchObject({ robe: ROBE, owned: [ROBE] });
    expect(await claim(ROBE)).toBe("OUTFIT_OWNED");
    expect(await claim("kim-o-diem-bao")).toBe("BAD_REQUEST");
  });

  const fight = async (mode: RunMode, zoneId = ZONE.id) => {
    const run = await call("POST", "/runs", {
      zoneId,
      characterId: "kiem-tu",
      mode,
    });
    expect(run.statusCode, run.body).toBe(201);
    const { id, stats } = run.json().data;
    const end = await call("POST", `/runs/${id}/finish`, { result: victory });
    expect(end.statusCode).toBe(200);
    return { stats, outcome: end.json().data };
  };

  it("mảnh: chưa Nguyên Anh hoặc trận chưa đủ bậc thì không rơi, Lịch luyện đủ bậc vẫn rơi", async () => {
    await database.db.insert(zoneProgress).values({
      playerId: (await database.db.select().from(characters))[0]!.playerId,
      zoneId: ZONE.id,
      mode: "thuong",
      cleared: true,
    });
    // Nợ Đạo chủng thì chưa vào trận được.
    const seeds = daoSeedGates(GAME_DATA).flatMap((g) => g.seeds[0]?.id ?? []);
    await set({ daoSeeds: seeds });
    expect((await fight("tam-ma")).outcome.shards).toBeNull();
    await set({ realmLevel: LEGENDARY_LEVEL });
    const low = zoneAt(OUTFIT_TIERS[1].shardsRank - 1);
    expect((await fight("thuong", low.id)).outcome.shards).toBeNull();
    const qty = shardsFor(outfitWith(SWORD)!, { mode: "thuong", zone: ZONE });
    const { outcome } = await fight("thuong");
    expect(outcome.shards).toEqual({ weaponId: SWORD, qty, total: qty });
    expect((await me()).wardrobe).toMatchObject({ shards: { [SWORD]: qty }, robe: ROBE });
  });

  it("đúc vũ khí: đủ mảnh mới được, đeo vào thì trận có chiêu, đúc rồi thì hết rơi mảnh", async () => {
    expect(await claim(SWORD)).toBe("OUTFIT_NOT_READY");
    const before = (await me()).wardrobe;
    await set({ wardrobe: { ...before, shards: { [SWORD]: FORGE - 1 } } });
    const { outcome } = await fight("tam-ma");
    expect(outcome.shards).toMatchObject({ qty: 1, total: FORGE });
    expect(await claim(SWORD)).toBe(200);
    expect((await me()).wardrobe).toMatchObject({ weapon: SWORD, shards: {} });

    const armed = await fight("tam-ma");
    expect(armed.stats.procs).toContainEqual(expect.objectContaining({ techniqueId: SWORD }));
    expect(armed.outcome.shards).toBeNull();
    // Ẩn hình vẫn có tác dụng, tháo ra thì hết.
    expect(await wear({ hideWeapon: true })).toBe(200);
    expect((await fight("tam-ma")).stats.procs).toHaveLength(1);
    expect(await wear({ weapon: null })).toBe(200);
    expect((await fight("tam-ma")).stats.procs).toHaveLength(0);
    expect((await me()).wardrobe).toMatchObject({ owned: [ROBE, SWORD] });
  });

  it("pháp tướng: mặc đủ bộ hạ đủ boss mới nhận, Kiếm Luân cần trận bậc cao hơn", async () => {
    const need = WARDROBE_RULES.phantomBosses;
    expect(await claim("tinh-long")).toBe("OUTFIT_NOT_READY");
    expect(await wear({ phantom: "tinh-long" })).toBe("OUTFIT_NOT_OWNED");
    // Trận trước đã tháo vũ khí nên không tính thêm.
    const before = (await me()).wardrobe;
    expect((await fight("tam-ma")).outcome.phantoms).toEqual([]);
    expect((await me()).wardrobe.deeds).toEqual(before.deeds);
    await set({
      wardrobe: {
        ...before,
        weapon: SWORD,
        deeds: { "tinh-long": need - 1, "kiem-luan": need - 1 },
      },
    });
    expect((await fight("tam-ma")).outcome.phantoms).toEqual([
      { id: "tinh-long", have: need, need },
    ]);
    expect((await fight("tam-ma")).outcome.phantoms).toEqual([]);
    // Đang cởi áo mà nhận pháp tướng thì mặc lại cả bộ, không thì không thấy gì.
    expect(await wear({ robe: null })).toBe(200);
    expect(await claim("tinh-long")).toBe(200);
    expect(await claim("tinh-long")).toBe("OUTFIT_OWNED");
    expect(await claim("kiem-luan")).toBe("OUTFIT_NOT_READY");
    expect(await claim("kim-o")).toBe("BAD_REQUEST");
    expect((await me()).wardrobe).toMatchObject({
      phantom: "tinh-long",
      robe: ROBE,
      weapon: SWORD,
    });
    expect(await wear({ phantom: null })).toBe(200);
  });

  it("hào quang: mua một lần, trừ đúng tiền; khôi phục bản cũ hơn thì hoàn cả hai", async () => {
    const stones = (v: number) =>
      database.db
        .update(currencies)
        .set({ amount: String(v) })
        .where(eq(currencies.code, "linh-thach"));
    await stones(59_999);
    expect(await code("/auras/linh-diep/claim")).toBe("NOT_ENOUGH_CURRENCY");
    expect(await code("/auras/u-minh/claim")).toBe("OUTFIT_NOT_READY");
    await stones(70_000);
    const saved = (await call("POST", "/snapshots")).json().data.id;
    expect(await code("/auras/linh-diep/claim")).toBe(200);
    expect(await code("/auras/linh-diep/claim")).toBe("OUTFIT_OWNED");
    expect(await wear({ aura: "linh-diep" })).toBe(200);
    const after = await state();
    expect(after.currencies["linh-thach"]).toBe(10_000);
    expect(after.auras).toEqual(["linh-diep"]);

    expect(await code(`/snapshots/${saved}/restore`)).toBe(200);
    const back = await state();
    expect(back.currencies["linh-thach"]).toBe(70_000);
    expect(back.auras).toEqual([]);
    expect((await me()).wardrobe).toMatchObject({ aura: null, owned: [ROBE, SWORD, "tinh-long"] });
  });

  it("cánh: Nguyên Anh mới mở, nhận xong chỉ đeo được ở ô cánh", async () => {
    await database.db
      .update(currencies)
      .set({ amount: "150000" })
      .where(eq(currencies.code, "linh-thach"));
    await set({ realmLevel: LEGENDARY_LEVEL - 1 });
    expect(await code("/auras/hac-vu/claim")).toBe("OUTFIT_LOCKED");
    await set({ realmLevel: LEGENDARY_LEVEL });
    expect(await code("/auras/hac-vu/claim")).toBe(200);
    expect((await state()).currencies["linh-thach"]).toBe(30_000);
    expect(await wear({ aura: "hac-vu" })).toBe("OUTFIT_NOT_OWNED");
    expect(await wear({ trail: "sinh-lien" })).toBe("OUTFIT_NOT_OWNED");
    expect(await wear({ wing: "hac-vu" })).toBe(200);
    expect((await me()).wardrobe).toMatchObject({ wing: "hac-vu", aura: null, trail: null });
  });

  it("bộ thứ hai: mảnh rơi ở nơi săn, vẫn tính pháp tướng bộ đang mặc, đúc rồi đổi qua lại được", async () => {
    const hunt = outfitWith(CRANE)!.weapon.huntZone!;
    const { playerId } = (await database.db.select().from(characters))[0]!;
    await database.db
      .insert(zoneProgress)
      .values(
        GAME_DATA.zones.flatMap((z) =>
          (["thuong", "tam-ma", "tuyet-dia", "thien-phat"] as const).map((mode) => ({
            playerId,
            zoneId: z.id,
            mode,
            cleared: true,
          })),
        ),
      )
      .onConflictDoNothing();
    const before = (await me()).wardrobe;
    await set({
      realmLevel: outfitLevels(outfitWith(CRANE)!).weapon,
      wardrobe: { ...before, robe: ROBE, weapon: SWORD, deeds: { "kiem-luan": 0 } },
    });
    const { outcome } = await fight("hon-don", hunt);
    expect(outcome.shards).toMatchObject({ weaponId: CRANE });
    expect(outcome.phantoms).toMatchObject([{ id: "kiem-luan", have: 1 }]);
    // Cả hai tiến độ đều được lưu, không cái nào đè cái nào.
    const after = (await me()).wardrobe;
    expect(after.shards[CRANE]).toBe(outcome.shards.qty);
    expect(after.deeds["kiem-luan"]).toBe(1);

    expect(await claim(CRANE)).toBe("OUTFIT_NOT_READY");
    await set({ wardrobe: { ...after, shards: { [CRANE]: OUTFIT_TIERS[2].weaponShards } } });
    expect(await claim(CRANE)).toBe(200);
    expect((await fight("tam-ma")).stats.procs).toMatchObject([{ techniqueId: CRANE }]);
    expect(await wear({ weapon: SWORD })).toBe(200);
    expect((await fight("tam-ma")).stats.procs).toMatchObject([{ techniqueId: SWORD }]);
  });

  it("file save từ trước khi có ngoại trang vẫn nhập được, coi như chưa có gì", async () => {
    const { data: save } = (await call("GET", "/export")).json();
    delete save.sig;
    delete save.tables.players[0].auras;
    for (const c of save.tables.characters) delete c.wardrobe;
    expect(await code("/import", save)).toBe(200);
    expect((await me()).wardrobe).toMatchObject({ robe: null, owned: [], shards: {} });
  });

  it("chơi lại từ đầu thì mất hết ngoại trang", async () => {
    await code("/auras/linh-diep/claim");
    expect((await call("POST", "/reset", { name: "Mới" })).statusCode).toBe(200);
    expect((await state()).auras).toEqual([]);
    expect((await me()).wardrobe).toMatchObject({ robe: null, owned: [] });
  });
});
