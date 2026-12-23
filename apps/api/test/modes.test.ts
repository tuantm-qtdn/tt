import type { RunResult } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { players, zoneProgress } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const dead: RunResult = {
  status: "dead",
  survivedSec: 240,
  kills: 200,
  elitesKilled: 0,
  bossKilled: false,
  chestsOpened: 0,
  level: 8,
  finalSkills: [{ id: "ngu-kiem", level: 3 }],
  damageBySkill: { "ngu-kiem": 5000 },
};

describe.skipIf(!DATABASE_URL)("chế độ chơi qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const code = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;
  const play = async (body: object, result: RunResult = dead) => {
    const res = await call("POST", "/runs", body);
    const run = res.json().data;
    if (!run) throw new Error(JSON.stringify(res.json()));
    const out = (await call("POST", `/runs/${run.id}/finish`, { result })).json().data;
    return { run, out };
  };

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("Tâm ma chỉ mở sau khi phá đảo giới đó", async () => {
    const req = { zoneId: "thanh-van-son", characterId: "kiem-tu", mode: "tam-ma" };
    expect(code(await call("POST", "/runs", req))).toBe("MODE_LOCKED");
    const [p] = await database.db.select().from(players);
    if (!p) throw new Error("chưa có người chơi");
    await database.db.insert(zoneProgress).values({
      playerId: p.id,
      zoneId: "thanh-van-son",
      mode: "thuong",
      cleared: true,
      bestKills: 0,
    });
    const { run, out } = await play(req);
    expect(run.rules).toMatchObject({ hpMult: 2, damageMult: 2, rewardMult: 2 });
    expect(out.rewards.spiritStones).toBeGreaterThan(0);
  });

  it("Thử thách ngày: GET /daily ổn định, trận dùng đúng seed, lần đầu thưởng gấp rưỡi", async () => {
    const a = (await call("GET", "/daily")).json().data;
    expect((await call("GET", "/daily")).json().data).toEqual(a);
    expect(a.completed).toBe(false);
    const first = await play({ zoneId: "khong-quan-trong", characterId: "kiem-tu", mode: "ngay" });
    expect(first.run.seed).toBe(a.seed);
    expect(first.run.zoneId).toBe(a.zoneId);
    expect((await call("GET", "/daily")).json().data.completed).toBe(true);
    const again = await play({ zoneId: "thanh-van-son", characterId: "kiem-tu", mode: "ngay" });
    expect(again.run.rules.rewardMult).toBe(1);
    // Cùng seed nên thưởng gốc như nhau: lần đầu gấp rưỡi.
    expect(first.out.rewards.spiritStones).toBe(Math.round(again.out.rewards.spiritStones * 1.5));
  });

  it("Tự tạo không thưởng, không ghi kỷ lục", async () => {
    const before = (await call("GET", "/state")).json().data.player;
    const { run, out } = await play({
      zoneId: "thanh-van-son",
      characterId: "kiem-tu",
      mode: "tu-tao",
      custom: { hpMult: 0.5, speedMult: 1, densityMult: 2, durationSec: 300 },
    });
    expect(run.rules).toMatchObject({ densityMult: 2, durationSec: 300, rewardMult: 0 });
    expect(out.rewards).toEqual({ cultivationExp: 0, spiritStones: 0, insight: 0 });
    const after = (await call("GET", "/state")).json().data.player;
    expect(after.zones.some((z: { mode: string }) => z.mode === "tu-tao")).toBe(false);
    expect(after.characters[0].masteryExp).toBe(before.characters[0].masteryExp);
  });

  it("Vô tận: kỷ lục là sống lâu nhất, thắng là không hợp lệ", async () => {
    const req = { zoneId: "thanh-van-son", characterId: "kiem-tu", mode: "vo-tan" };
    await play(req, { ...dead, survivedSec: 1200, bossKilled: true });
    await play(req, { ...dead, survivedSec: 600 });
    const z = (await call("GET", "/state"))
      .json()
      .data.player.zones.find((x: { mode: string }) => x.mode === "vo-tan");
    expect(z.bestTimeSec).toBe(1200);
    const run = (await call("POST", "/runs", req)).json().data;
    const bad = await call("POST", `/runs/${run.id}/finish`, {
      result: { ...dead, status: "victory", survivedSec: 1000, bossKilled: true },
    });
    expect(code(bad)).toBe("RUN_RESULT_INVALID");
  });
});
