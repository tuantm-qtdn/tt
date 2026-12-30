import { type RunResult, masteryExpFor, GAME_DATA, realmPower } from "@tt/shared";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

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

describe.skipIf(!DATABASE_URL)("Kinh mạch đồ qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const open = (id: string, nodeId: string) =>
    call("POST", `/characters/${id}/meridians`, { nodeId });
  const code = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;
  const chars = async () =>
    (await call("GET", "/state")).json().data.player.characters as {
      id: string;
      masteryExp: number;
      meridians: string[];
    }[];

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("thông thạo chỉ tăng cho tu sĩ đã dùng trong trận", async () => {
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    await call("POST", `/runs/${run.id}/finish`, { result: dead });
    const c = await chars();
    expect(c.find((x) => x.id === "kiem-tu")?.masteryExp).toBe(300);
    expect(c.find((x) => x.id === "hoa-phap-tu")?.masteryExp).toBe(0);
  });

  it("mở khóa tu sĩ khi đủ điều kiện", async () => {
    expect(code(await call("POST", "/characters/kiem-tu/unlock"))).toBe("CHARACTER_UNLOCKED");
    expect(code(await call("POST", "/characters/khong-co/unlock"))).toBe("BAD_REQUEST");
  });

  it("tu sĩ mới mở theo cảnh giới và thành tích", async () => {
    expect(code(await call("POST", "/characters/the-tu/unlock"))).toBe("UNLOCK_NOT_MET");
    await database.db.update(characters).set({ realmLevel: 9, daoSeeds: ["dan-khi-dao-co"] });
    expect((await call("POST", "/characters/the-tu/unlock")).json().data).toEqual({
      characterId: "the-tu",
    });
    const st = (await call("GET", "/state")).json().data.player;
    expect(st.characters).toHaveLength(13);
    const theTu = st.characters.find((c: { id: string }) => c.id === "the-tu");
    expect(theTu).toMatchObject({ unlocked: true, spiritRoot: { rerollsLeft: 3 } });
    // Đã chơi một trận thua: 1 tinh anh, 0 trận thắng.
    expect(st.records).toEqual({
      elitesKilled: 1,
      wins: 0,
      crafts: 0,
      clearedZones: [],
      towerFloor: 0,
    });
    expect(code(await call("POST", "/characters/phu-tu/unlock"))).toBe("UNLOCK_NOT_MET");
  });

  it("mở huyệt bằng điểm thông thạo, đúng thứ tự", async () => {
    expect(code(await open("kiem-tu", "trung-phu"))).toBe("MERIDIAN_LOCKED");
    const r = (await open("kiem-tu", "dan-dien")).json().data;
    expect(r).toEqual({ characterId: "kiem-tu", opened: ["dan-dien"], pointsLeft: 0 });
    expect(code(await open("kiem-tu", "dan-dien"))).toBe("MERIDIAN_OPEN");
    expect(code(await open("kiem-tu", "trung-phu"))).toBe("NOT_ENOUGH_POINTS");
    expect(code(await open("hoa-phap-tu", "dan-dien"))).toBe("NOT_ENOUGH_POINTS");
    expect(code(await open("kiem-tu", "khong-co"))).toBe("BAD_REQUEST");
  });

  it("huyệt đã mở tác dụng vào trận của đúng tu sĩ đó", async () => {
    await database.db
      .update(characters)
      .set({ masteryExp: String(masteryExpFor(5, GAME_DATA)) })
      .where(and(eq(characters.characterId, "kiem-tu")));
    await open("kiem-tu", "trung-phu");
    expect((await chars()).find((x) => x.id === "kiem-tu")?.meridians).toEqual([
      "dan-dien",
      "trung-phu",
    ]);
    const a = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    await call("POST", `/runs/${a.id}/finish`, { result: dead });
    const b = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "hoa-phap-tu" })
    ).json().data;
    // Huyệt cho 20 sinh lực, nhân thêm sức của cảnh giới (tầng 9 đặt ở test trên).
    expect(a.stats.maxHp - b.stats.maxHp).toBe(Math.round(20 * realmPower(9)));
  });
});
