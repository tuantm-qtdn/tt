import { BREAKTHROUGH_PILLS, REALMS, Rng, type RunResult } from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buffs, characters, players, stacks } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const victory: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 3800,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 42,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: { "ngu-kiem": 500000 },
};

const seedFor = (success: boolean, chance: number) => {
  for (let i = 0; ; i++) if (Rng.fromSeed(`bt-${i}`).chance(chance) === success) return `bt-${i}`;
};

/** Chỉ đan đột phá; bí tịch, thảo dược rơi sau trận không tính ở đây. */
const pills = (list: { code: string; quality: string; qty: number }[]) =>
  list.filter((x) => BREAKTHROUGH_PILLS.some((p) => p.id === x.code));

describe.skipIf(!DATABASE_URL)("đột phá qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const KIEM = { characterId: "kiem-tu" };
  type Row = { id: string; realmLevel: number; cultivationExp: number; daoSeeds: string[] };
  const kiem = (p: { characters: Row[] }) => p.characters.find((c) => c.id === "kiem-tu")!;
  const full = REALMS[8]!.expToNext;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const win = async (characterId = "kiem-tu") => {
    const run = (await call("POST", "/runs", { zoneId: "thanh-van-son", characterId })).json().data;
    return {
      run,
      out: (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data,
    };
  };
  const toBottleneck = () =>
    database.db
      .update(characters)
      .set({ realmLevel: 8, cultivationExp: String(full) })
      .where(eq(characters.characterId, "kiem-tu"));

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("chưa đủ tu vi thì NOT_ENOUGH_EXP", async () => {
    const res = await call("POST", "/cultivation/breakthrough", KIEM);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: "NOT_ENOUGH_EXP" } });
  });

  it("đủ tu vi nhưng thiếu đan thì NO_BREAKTHROUGH_PILL", async () => {
    await toBottleneck();
    const res = await call("POST", "/cultivation/breakthrough", KIEM);
    expect(res.json()).toMatchObject({ error: { code: "NO_BREAKTHROUGH_PILL" } });
  });

  it("thắng trận không còn rơi đan đột phá (giờ luyện ở Luyện đan); vào trận có chỉ số theo cảnh giới", async () => {
    const { run, out } = await win();
    expect(pills(out.stacks)).toEqual([]);
    const [p] = await database.db.select().from(players);
    await database.db
      .insert(stacks)
      .values({ playerId: p!.id, code: "truc-co-dan", quality: "pham", qty: 2 });
    expect(run.stats.maxHp).toBeGreaterThan(100);
    expect(run.stats.damagePct).toBe(0);
    expect(pills((await state()).stacks)).toEqual([
      { code: "truc-co-dan", quality: "pham", qty: 2 },
    ]);
  });

  it("thất bại: mất đúng 20% tu vi, mất đan, −20% sát thương trong 30 phút, hết giờ thì tan", async () => {
    await toBottleneck();
    call.nextSeed(seedFor(false, 0.9));
    const res = await call("POST", "/cultivation/breakthrough", KIEM);
    expect(res.statusCode).toBe(200);
    const { result, state: s } = res.json().data;
    expect(result).toMatchObject({ success: false, chance: 0.9, realmAfter: 8 });
    expect(result.lostExp).toBe(Math.floor(full * 0.2));
    expect(kiem(s.player).cultivationExp).toBe(full - Math.floor(full * 0.2));
    expect(pills(s.player.stacks)).toEqual([{ code: "truc-co-dan", quality: "pham", qty: 1 }]);
    expect(s.player.buffs).toMatchObject([{ code: "tam-ma", value: -20, characterId: "kiem-tu" }]);
    const left = Date.parse(s.player.buffs[0].expiresAt) - Date.now();
    expect(left).toBeGreaterThan(29 * 60_000);
    expect(left).toBeLessThanOrEqual(30 * 60_000);

    // Tâm ma chỉ ám Kiếm tu: Hỏa pháp tu vào trận không dính và không tiêu mất.
    const other = await win("hoa-phap-tu");
    expect(other.run.buffs).toEqual([]);

    const first = await win();
    expect(first.run.stats.damagePct).toBe(-20);
    expect(first.run.buffs).toEqual([{ code: "tam-ma", value: -20 }]);
    // Trận thứ hai trong 30 phút vẫn còn bị.
    expect((await win()).run.stats.damagePct).toBe(-20);
    await database.db.update(buffs).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await state()).buffs).toEqual([]);
    expect((await win()).run.stats.damagePct).toBe(0);
  });

  it("thất bại lần nữa không cộng dồn; Thanh Tâm Đan xóa Tâm ma, không bị thì không mất đan", async () => {
    const [p] = await database.db.select().from(players);
    await database.db.insert(stacks).values([
      { playerId: p!.id, code: "truc-co-dan", quality: "dia", qty: 2 },
      { playerId: p!.id, code: "thanh-tam-dan", quality: "pham", qty: 2 },
    ]);
    for (let i = 0; i < 2; i++) {
      await toBottleneck();
      call.nextSeed(seedFor(false, 0.95));
      const body = { ...KIEM, pillQuality: "dia" };
      expect((await call("POST", "/cultivation/breakthrough", body)).statusCode).toBe(200);
    }
    expect((await state()).buffs).toHaveLength(1);

    const use = (characterId: string) =>
      call("POST", "/pills/use", { characterId, code: "thanh-tam-dan", quality: "pham" });
    expect((await use("hoa-phap-tu")).json()).toMatchObject({ error: { code: "PILL_NOT_USABLE" } });
    expect((await use("kiem-tu")).json().data).toMatchObject({ kind: "cleanse", used: 1 });
    expect((await state()).buffs).toEqual([]);
    expect((await use("kiem-tu")).statusCode).toBe(409);
    const left = (await state()).stacks.find((x: { code: string }) => x.code === "thanh-tam-dan");
    expect(left.qty).toBe(1);
  });

  it("đan hỗ trợ: tăng tỉ lệ, giữ tu vi khi thất bại, uống là mất; thiếu thì không mất gì", async () => {
    await toBottleneck();
    const [p] = await database.db.select().from(players);
    await database.db.insert(stacks).values([
      { playerId: p!.id, code: "truc-co-dan", quality: "linh", qty: 1 },
      { playerId: p!.id, code: "ho-mach-dan", quality: "pham", qty: 1 },
    ]);
    const qty = async (code: string, quality: string) =>
      (await state()).stacks.find(
        (s: { code: string; quality: string }) => s.code === code && s.quality === quality,
      )?.qty ?? 0;
    const go = (supports: object[]) =>
      call("POST", "/cultivation/breakthrough", { ...KIEM, pillQuality: "linh", supports });
    const guard = { code: "ho-mach-dan", quality: "pham" };

    const missing = await go([guard, { code: "ti-loi-dan", quality: "pham" }]);
    expect(missing.json()).toMatchObject({ error: { code: "NO_PILL" } });
    expect((await go([{ code: "tu-khi-dan", quality: "pham" }])).statusCode).toBe(400);
    expect((await go([guard, guard])).statusCode).toBe(400);
    expect(await qty("truc-co-dan", "linh")).toBe(1);
    expect(await qty("ho-mach-dan", "pham")).toBe(1);

    call.nextSeed(seedFor(false, 0.95));
    const { result, state: s } = (await go([guard])).json().data;
    expect(result).toMatchObject({ success: false, heartDemon: false, supports: [guard] });
    expect(result.lostExp).toBe(Math.floor(full * 0.1));
    expect(s.player.buffs).toEqual([]);
    expect(await qty("truc-co-dan", "linh")).toBe(0);
    expect(await qty("ho-mach-dan", "pham")).toBe(0);
  });

  it("thành công: lên Trúc Cơ tầng 1, tu vi về 0, chỉ số tăng", async () => {
    await toBottleneck();
    const before = pills((await state()).stacks)[0]!.qty;
    call.nextSeed(seedFor(true, 0.9));
    const { result, state: s } = (await call("POST", "/cultivation/breakthrough", KIEM)).json()
      .data;
    expect(result).toMatchObject({ success: true, realmBefore: 8, realmAfter: 9 });
    expect(kiem(s.player)).toMatchObject({ realmLevel: 9, cultivationExp: 0 });
    expect(pills(s.player.stacks)[0]?.qty ?? 0).toBe(before - 1);
    expect(kiem(s.player).daoSeeds).toEqual([]);
    const blocked = await call("POST", "/runs", {
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
    });
    expect(blocked.json()).toMatchObject({ error: { code: "DAO_SEED_PENDING" } });
    const early = await call("POST", "/cultivation/dao-seed", { ...KIEM, seedId: "sat-dan" });
    expect(early.json()).toMatchObject({ error: { code: "DAO_SEED_NOT_OFFERED" } });
    const chosen = await call("POST", "/cultivation/dao-seed", {
      ...KIEM,
      seedId: "kiem-y-dao-co",
    });
    expect(kiem(chosen.json().data.player).daoSeeds).toEqual(["kiem-y-dao-co"]);
    // Mỗi cảnh giới chỉ chọn một lần, không đổi được.
    const again = await call("POST", "/cultivation/dao-seed", {
      ...KIEM,
      seedId: "dan-khi-dao-co",
    });
    expect(again.json()).toMatchObject({ error: { code: "DAO_SEED_NOT_OFFERED" } });
    const next = (await win()).run;
    expect(next.stats.daoSeeds).toEqual(["kiem-y-dao-co"]);
    const lk = next.stats.maxHp;
    expect(lk).toBeGreaterThan(Math.round(100 * REALMS[8]!.statMultiplier));
  });

  it("hồ sơ lên cao từ trước khi có Đạo chủng: chọn bù từng cảnh giới rồi mới vào trận được", async () => {
    await database.db.update(characters).set({ realmLevel: 27, daoSeeds: [] });
    const enter = () => call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" });
    for (const seedId of ["ban-thach-dao-co", "bao-dan", "than-thuc"]) {
      expect((await enter()).json()).toMatchObject({ error: { code: "DAO_SEED_PENDING" } });
      expect((await call("POST", "/cultivation/dao-seed", { ...KIEM, seedId })).statusCode).toBe(
        200,
      );
    }
    const run = (await enter()).json().data;
    expect(run.stats.daoSeeds).toEqual(["ban-thach-dao-co", "bao-dan", "than-thuc"]);
    expect(run.stats.extraRerolls).toBe(2);
  });
});
