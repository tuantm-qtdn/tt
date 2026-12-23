import { ACHIEVEMENTS, type AchievementView, type RunResult } from "@tt/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
  healsPicked: 1,
};

describe.skipIf(!DATABASE_URL)("Thành tựu qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const view = async (id: string): Promise<AchievementView> =>
    (await state()).achievements.find((a: AchievementView) => a.id === id);
  const claim = (body: object = {}) => call("POST", "/achievements/claim", body);

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("hồ sơ mới: đủ thành tựu, chưa có gì để nhận", async () => {
    const s = await state();
    expect(s.achievements.map((a: AchievementView) => a.id)).toEqual(ACHIEVEMENTS.map((a) => a.id));
    expect((await claim()).json().error.code).toBe("ACHIEVEMENT_NOT_READY");
    expect((await claim({ id: "khong-co" })).statusCode).toBe(400);
  });

  it("đo từ trận đã chơi, không tính Tự tạo", async () => {
    for (const mode of ["thuong", "tu-tao"]) {
      const run = (
        await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu", mode })
      ).json().data;
      const done = await call("POST", `/runs/${run.id}/finish`, {
        result:
          mode === "tu-tao"
            ? {
                ...victory,
                status: "retreat",
                bossKilled: false,
                survivedSec: 600,
                kills: 500,
                elitesKilled: 0,
                chestsOpened: 0,
                level: 5,
              }
            : victory,
      });
      expect(done.statusCode).toBe(200);
    }
    expect(await view("bach-thang")).toMatchObject({ progress: 1, claimed: 0 });
    expect(await view("tru-yeu")).toMatchObject({ progress: 3800 });
    expect(await view("cuu-gioi")).toMatchObject({ progress: 1 });
    expect(await view("do-long")).toMatchObject({ progress: 1 });
    expect(await view("thong-huyen")).toMatchObject({ progress: 42 });
    expect(await view("dao-tam")).toMatchObject({ progress: 3 });
    expect(await view("dong-dao")).toMatchObject({ progress: 2 });
  });

  it("đo từ nhật ký và trang bị rơi", async () => {
    await database.db.execute(sql`
      insert into event_log (player_id, type, payload) select id, t.type, t.payload::jsonb
      from players, (values
        ('alchemy.crafted', '{"req":{"times":3}}'), ('alchemy.crafted', '{"req":{}}'),
        ('item.salvaged', '{"count":7}'), ('item.enhanced', '{"to":6}'),
        ('item.enhance_failed', '{"to":12}')) t(type, payload)`);
    await database.db.execute(sql`
      update runs set outcome = jsonb_set(outcome, '{items}',
        '[{"quality":"linh"},{"quality":"thien"},{"quality":"huyen"}]') where mode = 'thuong'`);
    expect((await view("dan-dao")).progress).toBe(4);
    expect((await view("phan-giai")).progress).toBe(7);
    expect((await view("luyen-khi")).progress).toBe(6);
    expect((await view("ky-bao")).progress).toBe(5);
  });

  it("nhận từng cái cộng tiền đúng một lần, kể cả gửi hai lần cùng lúc", async () => {
    const before = (await state()).currencies["linh-thach"];
    const both = await Promise.all([claim({ id: "bach-thang" }), claim({ id: "bach-thang" })]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect((await state()).currencies["linh-thach"]).toBe(before + 300);
    expect(await view("bach-thang")).toMatchObject({ claimed: 1 });
  });

  it("khôi phục bản sao lưu trước khi nhận thì trả lại cả tiền lẫn lượt nhận", async () => {
    const before = await state();
    const snap = (await call("POST", "/snapshots")).json().data;
    const got = (await claim()).json().data;
    const after = await state();
    for (const [code, n] of Object.entries<number>(got.reward))
      expect(after.currencies[code]).toBe(before.currencies[code] + n);
    expect((await claim()).statusCode).toBe(409);
    // Khôi phục giữ thưởng "bach-thang" đã nhận trước bản sao lưu.
    expect((await call("POST", `/snapshots/${snap.id}/restore`)).statusCode).toBe(200);
    const back = await state();
    expect(back.currencies).toEqual(before.currencies);
    expect(back.achievements).toEqual(before.achievements);
  });

  it("nhập được file save cũ chưa có bảng thành tựu", async () => {
    const save = (await call("GET", "/export")).json().data;
    expect(save.tables.achievement_claims).toHaveLength(1);
    delete save.tables.achievement_claims;
    expect((await call("POST", "/import", save)).statusCode).toBe(200);
    expect(await view("bach-thang")).toMatchObject({ claimed: 0 });
  });
});
