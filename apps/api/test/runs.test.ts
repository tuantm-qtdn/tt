import { GAME_DATA, REALMS, Rng, type RunResult, computeRunRewards } from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, runs } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const ZONE = "thanh-van-son";

const dead: RunResult = {
  status: "dead",
  survivedSec: 300,
  kills: 400,
  elitesKilled: 1,
  bossKilled: false,
  chestsOpened: 1,
  level: 12,
  finalSkills: [{ id: "ngu-kiem", level: 5 }],
  damageBySkill: { "ngu-kiem": 12000 },
};

const victory: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 3800,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 42,
  finalSkills: [
    { id: "ngu-kiem", level: 8 },
    { id: "hoa-cau", level: 6 },
  ],
  damageBySkill: { "ngu-kiem": 500000, "hoa-cau": 200000 },
};

describe.skipIf(!DATABASE_URL)("trận qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const start = async (characterId = "kiem-tu") =>
    call("POST", "/runs", { zoneId: ZONE, characterId });

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("bắt đầu trận: trả seed, chỉ một trận đang chơi", async () => {
    const res = await start();
    expect(res.statusCode).toBe(201);
    const run = res.json().data;
    expect(run).toMatchObject({ zoneId: ZONE, characterId: "kiem-tu", mode: "thuong" });
    expect(run.seed).toBeTruthy();
    expect((await state()).activeRun).toEqual(run);

    const again = await start("hoa-phap-tu");
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ error: { code: "RUN_ALREADY_ACTIVE" } });
  });

  it("giới hoặc tu sĩ không có thì báo lỗi", async () => {
    expect(
      (await call("POST", "/runs", { zoneId: "khong-co", characterId: "kiem-tu" })).statusCode,
    ).toBe(400);
  });

  it("kết quả vượt trần trả RUN_RESULT_INVALID, trận vẫn đang chơi", async () => {
    const { activeRun } = await state();
    const res = await call("POST", `/runs/${activeRun.id}/finish`, {
      result: { ...dead, kills: 999_999 },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ error: { code: "RUN_RESULT_INVALID" } });
    expect((await state()).activeRun?.id).toBe(activeRun.id);
  });

  it("seed phần thưởng không nằm trong câu trả lời nào của server", async () => {
    const [row] = await database.db.select().from(runs).where(eq(runs.status, "active"));
    if (!row) throw new Error("chưa có trận");
    expect(row.rewardSeed).not.toBe(row.seed);
    for (const url of ["/state", "/journal", "/records", "/export"])
      expect((await call("GET", url)).body).not.toContain(row.rewardSeed);
  });

  it("kết thúc: thưởng đúng computeRunRewards với seed thưởng của trận, gửi hai lần chỉ nhận một lần", async () => {
    const before = await state();
    const run = before.activeRun;
    const [row] = await database.db.select().from(runs).where(eq(runs.id, run.id));
    const expected = computeRunRewards(Rng.fromSeed(row!.rewardSeed), dead, {
      zone: GAME_DATA.zones[0]!,
      spiritRootElements: before.characters.find((c: { id: string }) => c.id === "kiem-tu")
        .spiritRoot.elements.length,
      cultivationBonus: 0,
    });
    const first = await call("POST", `/runs/${run.id}/finish`, { result: dead });
    expect(first.statusCode).toBe(200);
    expect(first.body).not.toContain(row!.rewardSeed);
    expect(first.json().data).toMatchObject({
      status: "dead",
      rewards: {
        cultivationExp: expected.cultivationExp,
        spiritStones: expected.spiritStones,
        insight: expected.insight,
      },
    });

    const second = await call("POST", `/runs/${run.id}/finish`, { result: victory });
    expect(second.json().data).toEqual(first.json().data);

    const after = await state();
    expect(after.activeRun).toBeNull();
    expect(after.currencies["linh-thach"]).toBe(expected.spiritStones);
    expect(after.currencies["ngo-dao"]).toBe(expected.insight);
    const of = (s: { characters: { id: string }[] }) =>
      s.characters.find((c) => c.id === "kiem-tu") as unknown as Parameters<typeof total>[0];
    const total = (s: { realmLevel: number; cultivationExp: number }) =>
      REALMS.slice(0, s.realmLevel).reduce((a, r) => a + r.expToNext, 0) + s.cultivationExp;
    expect(total(of(after)) - total(of(before))).toBe(expected.cultivationExp);
    expect(after.characters.find((c: { id: string }) => c.id === "kiem-tu").masteryExp).toBe(300);
    expect(after.zones).toEqual([
      {
        zoneId: ZONE,
        mode: "thuong",
        cleared: false,
        bestTimeSec: null,
        bestKills: 400,
        bestFloor: null,
      },
    ]);
  });

  it("đã vào trận thì không roll lại linh căn được, tu sĩ chưa đánh thì vẫn được", async () => {
    const left = (p: { characters: { id: string; spiritRoot: { rerollsLeft: number } }[] }) =>
      ["kiem-tu", "hoa-phap-tu"].map(
        (id) => p.characters.find((c) => c.id === id)?.spiritRoot.rerollsLeft,
      );
    expect(left(await state())).toEqual([0, 3]);
    expect((await call("POST", "/characters/hoa-phap-tu/spirit-root/reroll")).statusCode).toBe(200);
    expect(left(await state())).toEqual([0, 2]);
    const res = await call("POST", "/characters/kiem-tu/spirit-root/reroll");
    expect(res.json()).toMatchObject({ error: { code: "SPIRIT_ROOT_LOCKED" } });
  });

  it("thắng thì lên giai nhỏ, ghi phá đảo và thời gian", async () => {
    const run = (await start("hoa-phap-tu")).json().data;
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    expect(out.status).toBe("victory");
    expect(out.realmAfter).toBeGreaterThan(out.realmBefore);
    expect(out.levelsGained).toBe(out.realmAfter - out.realmBefore);
    const s = await state();
    const realmOf = (id: string) =>
      s.characters.find((c: { id: string }) => c.id === id).realmLevel;
    expect(realmOf("hoa-phap-tu")).toBe(out.realmAfter);
    // Kiếm tu không được chia tu vi của Hỏa pháp tu.
    expect(realmOf("kiem-tu")).toBeLessThan(out.realmAfter);
    expect(s.zones[0]).toMatchObject({ cleared: true, bestTimeSec: 960, bestKills: 3800 });
  });

  it("kẹt ở bình cảnh Luyện Khí tầng 9 thì tu vi dư bị bỏ", async () => {
    await database.db.update(characters).set({ realmLevel: 8, cultivationExp: "0" });
    const run = (await start()).json().data;
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    const cap = REALMS[8]!.expToNext;
    const gained = out.rewards.cultivationExp;
    expect(out).toMatchObject({ realmAfter: 8, atBottleneck: gained >= cap });
    expect(out.wastedExp).toBe(Math.max(0, gained - cap));
    const [c] = await database.db
      .select()
      .from(characters)
      .where(eq(characters.characterId, "kiem-tu"));
    expect(Number(c!.cultivationExp)).toBe(Math.min(gained, cap));
  });

  it("bỏ trận: không gửi kết quả thì không thưởng, gửi thì tính như rút lui", async () => {
    const a = (await start()).json().data;
    const none = (await call("POST", `/runs/${a.id}/abandon`, {})).json().data;
    expect(none).toMatchObject({
      status: "abandoned",
      rewards: { cultivationExp: 0, spiritStones: 0, insight: 0 },
    });

    const b = (await start()).json().data;
    const res = await call("POST", `/runs/${b.id}/abandon`, {
      result: { ...dead, status: "victory" },
    });
    expect(res.statusCode).toBe(200);
    // Thắng bị đổi thành rút lui, nhưng rút lui mà hạ boss vẫn hợp lệ; ở đây chưa hạ nên thưởng không có phần hoàn thành.
    expect(res.json().data.status).toBe("abandoned");
    expect(res.json().data.rewards.spiritStones).toBeGreaterThan(0);
  });

  it("trận không tồn tại trả 404", async () => {
    for (const id of ["khong-phai-uuid", "00000000-0000-4000-8000-000000000000"]) {
      const res = await call("POST", `/runs/${id}/finish`, { result: dead });
      expect(res.statusCode).toBe(404);
    }
  });
});
