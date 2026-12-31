import {
  GAME_DATA,
  cultivationMultOf,
  modeRules,
  type RunResult,
  TOWER,
  ZONE_LADDER,
} from "@tt/shared";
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

  it("giới sau mở khi phá đảo giới trước, không cần cảnh giới", async () => {
    const at = (zoneId: string) => ({ zoneId, characterId: "kiem-tu", mode: "thuong" });
    expect(code(await call("POST", "/runs", at("van-doc-trach")))).toBe("ZONE_LOCKED");
    const [p] = await database.db.select().from(players);
    if (!p) throw new Error("chưa có người chơi");
    const won = { playerId: p.id, zoneId: "thanh-van-son", mode: "thuong", cleared: true };
    await database.db.insert(zoneProgress).values({ ...won, bestKills: 0 });
    expect((await play(at("van-doc-trach"))).run.zoneId).toBe("van-doc-trach");
    expect(code(await call("POST", "/runs", at("hoa-diem-son")))).toBe("ZONE_LOCKED");
    await database.db.delete(zoneProgress);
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
    expect(run.rules).toEqual(modeRules("tam-ma"));
    expect(out.rewards.spiritStones).toBeGreaterThan(0);
  });

  it("độ khó mở lần lượt, lần đầu phá đảo có thưởng riêng đúng một lần", async () => {
    const at = (mode: string) => ({ zoneId: "thanh-van-son", characterId: "kiem-tu", mode });
    expect(code(await call("POST", "/runs", at("tuyet-dia")))).toBe("MODE_LOCKED");
    const zone = GAME_DATA.zones[0];
    if (!zone) throw new Error("thiếu giới");
    const won: RunResult = {
      ...dead,
      status: "victory",
      survivedSec: zone.durationSec + 60,
      kills: 1500,
      elitesKilled: 3,
      bossKilled: true,
      chestsOpened: 2,
      level: 25,
    };
    const first = await play(at("tam-ma"), won);
    expect(first.out.firstClear).toEqual({ insight: 10, spiritStones: 500 });
    const again = await play(at("tam-ma"), won);
    expect(again.out.firstClear).toBeNull();
    const plain = await play(at("thuong"), won);
    // Cùng kết quả thì tu vi chỉ khác nhau ở số nhân tu vi của độ khó.
    expect(again.out.rewards.cultivationExp / plain.out.rewards.cultivationExp).toBeCloseTo(
      cultivationMultOf(modeRules("tam-ma")),
      1,
    );
    const next = await play(at("tuyet-dia"));
    expect(next.run.rules).toMatchObject({ eliteExtra: 1, itemLevelBonus: 10 });
    expect(next.out.firstClear).toBeNull();
    expect(code(await call("POST", "/runs", at("thien-phat")))).toBe("MODE_LOCKED");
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
    // Tu vi không có phần ngẫu nhiên nên so được: lần đầu gấp rưỡi. Linh thạch mỗi trận rút khác nhau.
    expect(first.out.rewards.cultivationExp).toBe(
      Math.round(again.out.rewards.cultivationExp * 1.5),
    );
  });

  it("Tự tạo không thưởng, không ghi kỷ lục", async () => {
    const before = (await call("GET", "/state")).json().data.player;
    const { run, out } = await play(
      {
        zoneId: "thanh-van-son",
        characterId: "kiem-tu",
        mode: "tu-tao",
        custom: { hpMult: 0.5, speedMult: 1, densityMult: 2, durationSec: 300 },
      },
      { ...dead, status: "victory", survivedSec: 320, elitesKilled: 1, bossKilled: true },
    );
    expect(run.rules).toMatchObject({ densityMult: 2, durationSec: 300, rewardMult: 0 });
    expect(out.rewards).toEqual({ cultivationExp: 0, spiritStones: 0, insight: 0 });
    const after = (await call("GET", "/state")).json().data.player;
    // Không cộng vào điều kiện mở tu sĩ, linh sủng.
    expect(after.records).toEqual(before.records);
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

  it("Leo tháp: báo phá trọng trong 1 giây thì bị từ chối", async () => {
    const open = (await call("GET", "/state")).json().data.player.activeRun;
    if (open) await call("POST", `/runs/${open.id}/abandon`, {});
    const req = { zoneId: "thanh-van-son", characterId: "kiem-tu", mode: "leo-thap" };
    const run = (await call("POST", "/runs", req)).json().data;
    const result = {
      ...dead,
      survivedSec: 1,
      kills: 0,
      level: 1,
      bossKilled: true,
      floorsCleared: 10,
    };
    expect(code(await call("POST", `/runs/${run.id}/finish`, { result }))).toBe(
      "RUN_RESULT_INVALID",
    );
  });

  it("Leo tháp: luôn từ tầng 1, thưởng tầng mới một lần qua nhiều trọng, giữ tầng cao nhất", async () => {
    const state = async () => (await call("GET", "/state")).json().data.player;
    const mine = async () =>
      (await state()).zones.filter((x: { mode: string }) => x.mode === "leo-thap");
    const [first, second] = ZONE_LADDER.map((z) => z.id);
    const req = { zoneId: first, characterId: "kiem-tu", mode: "leo-thap" };
    // Test trước để lại một trận đang mở.
    const open = (await state()).activeRun;
    if (open) await call("POST", `/runs/${open.id}/abandon`, {});

    const one = await play({ ...req, zoneId: second }, { ...dead, floorsCleared: 5 });
    expect(one.run.zoneId).toBe(first);
    expect(one.run.rules.tower).toBe(true);
    expect(one.run.rules.perks).toMatchObject({ known: 0, bossCutPct: 0 });
    const fc = TOWER.firstClear;
    expect(one.out.tower).toMatchObject({
      floor: 5,
      bestFloor: 5,
      newFloors: 5,
      spiritStones: 4 * fc.normal.spiritStones + fc.boss.spiritStones,
      insight: fc.boss.insight,
    });
    expect(one.out.tower.seals).toBeGreaterThan(0);
    expect((await state()).currencies["thap-an"]).toBe(one.out.tower.seals);
    const worse = await play(req, { ...dead, floorsCleared: 3 });
    expect(worse.out.tower).toMatchObject({ floor: 3, bestFloor: 5, newFloors: 0 });
    expect(await mine()).toMatchObject([{ bestFloor: 5, cleared: false, bestTimeSec: null }]);

    // Một lượt đi qua hết trọng 1 rồi dừng ở trọng 2.
    const far = { ...dead, survivedSec: 600, floorsCleared: 13, bossKilled: true };
    const two = await play(req, far);
    expect(two.out.tower).toMatchObject({ floor: 13, bestFloor: 13, newFloors: 8 });
    expect(await mine()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ zoneId: first, bestFloor: 10, cleared: true, bestTimeSec: null }),
        expect.objectContaining({ zoneId: second, bestFloor: 3, cleared: false }),
      ]),
    );
    expect(
      (await state()).achievements.find((a: { id: string }) => a.id === "dang-thap").progress,
    ).toBe(13);
    const log = JSON.stringify((await call("GET", "/journal")).json().data);
    expect(log.match(/"higher":true/g)).toHaveLength(2);

    // Lượt sau vẫn từ tầng 1, trọng đã phá thì qua nhanh.
    const next = (await call("POST", "/runs", req)).json().data;
    expect(next.rules.perks.known).toBe(1);
    await call("POST", `/runs/${next.id}/abandon`, {});
  });

  it("Tháp đồ: nâng bằng Tháp ấn, chỉ có tác dụng trong tháp, tẩy thì hoàn đủ", async () => {
    const state = async () => (await call("GET", "/state")).json().data.player;
    const req = { zoneId: ZONE_LADDER[0]?.id, characterId: "kiem-tu" };
    const statsOf = async (mode: string) => {
      const run = (await call("POST", "/runs", { ...req, mode })).json().data;
      await call("POST", `/runs/${run.id}/abandon`, {});
      return run.stats;
    };
    const [tower, normal] = [await statsOf("leo-thap"), await statsOf("thuong")];
    expect(tower.atk).toBe(normal.atk);
    const before = (await state()).currencies["thap-an"];
    expect(before).toBeGreaterThan(0);
    expect(code(await call("POST", "/tower/upgrade", { nodeId: "thap-sat-khi" }))).toBe(
      "META_LOCKED",
    );
    expect(code(await call("POST", "/meta/upgrade", { nodeId: "thap-goc" }))).toBe("BAD_REQUEST");
    const up = (await call("POST", "/tower/upgrade", { nodeId: "thap-goc" })).json().data;
    expect(up.level).toBe(1);
    const after = await state();
    expect(after.towerTree).toEqual([{ nodeId: "thap-goc", level: 1 }]);
    expect(after.meta).toEqual([]);
    expect(after.currencies["thap-an"]).toBe(before - up.cost);
    expect((await statsOf("leo-thap")).atk).toBeGreaterThan(tower.atk);
    expect((await statsOf("thuong")).atk).toBe(normal.atk);

    // Tẩy tủy Linh mạch không đụng tới Tháp đồ.
    await call("POST", "/meta/reset", {});
    expect((await state()).towerTree).toHaveLength(1);
    expect((await call("POST", "/tower/reset", {})).json().data.refunded).toBe(up.cost);
    const end = await state();
    expect(end.towerTree).toEqual([]);
    expect(end.currencies["thap-an"]).toBe(before);
    expect(code(await call("POST", "/tower/upgrade", { nodeId: "khong-co" }))).toBe("BAD_REQUEST");
  });
});
