import type { RunResult } from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters } from "../src/db/schema.ts";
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
  finalSkills: [
    { id: "ngu-kiem", level: 8 },
    { id: "hoa-cau", level: 6 },
  ],
  damageBySkill: { "ngu-kiem": 500000, "hoa-cau": 200000 },
  healsPicked: 1,
};

describe.skipIf(!DATABASE_URL)("Đạo tâm và kỷ lục qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("hoàn thành Đạo tâm ghi vào characters, thưởng Ngộ đạo, chỉ một lần", async () => {
    const play = async () => {
      const run = (
        await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
      ).json().data;
      return (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    };
    const first = await play();
    expect(first.daoTam.map((d: { id: string }) => d.id)).toEqual([
      "kiem-tu-nhap-mon",
      "kiem-tu-bach-chien",
      "kiem-tu-thong-huyen",
    ]);
    const second = await play();
    expect(second.daoTam).toEqual([]);
    // Ngộ đạo lần đầu nhiều hơn đúng 20 + 30 + 40 (cùng kết quả, khác seed nên so tối thiểu).
    expect(first.rewards.insight).toBeGreaterThanOrEqual(90);
    const st = (await call("GET", "/state")).json().data.player;
    expect(st.characters[0].daoTam).toHaveLength(3);
    // Trận sau có bonus sinh lực, công, bạo kích.
    // Đưa hai tu sĩ về cùng cảnh giới, linh căn không hợp không xung, để chỉ còn khác phần Đạo tâm.
    for (const [id, element] of [
      ["kiem-tu", "moc"],
      ["hoa-phap-tu", "kim"],
    ] as const)
      await database.db
        .update(characters)
        .set({ realmLevel: 0, spiritRoot: { elements: [element], rerollsLeft: 0 } })
        .where(eq(characters.characterId, id));
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    const other = await call("POST", `/runs/${run.id}/abandon`, {});
    expect(other.statusCode).toBe(200);
    const plain = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "hoa-phap-tu" })
    ).json().data;
    expect(run.stats.maxHp - plain.stats.maxHp).toBe(15);
    expect(run.stats.atk - plain.stats.atk).toBe(2);
    await call("POST", `/runs/${plain.id}/abandon`, {});
  });

  it("GET /records tổng hợp theo giới, chế độ, tu sĩ", async () => {
    const r = (await call("GET", "/records")).json().data;
    expect(r.totals).toMatchObject({ runs: 2, wins: 2, kills: 7600, elitesKilled: 8 });
    expect(r.zones).toEqual([
      {
        zoneId: "thanh-van-son",
        mode: "thuong",
        cleared: true,
        bestTimeSec: 960,
        bestKills: 3800,
        longestSec: 960,
        bestFloor: null,
      },
    ]);
    expect(r.characters).toEqual([
      {
        characterId: "kiem-tu",
        runs: 2,
        wins: 2,
        bestKills: 3800,
        bestLevel: 42,
        longestSec: 960,
        playSec: 1920,
        bestWin: { zoneId: "thanh-van-son", mode: "thuong" },
        fastestBoss: { zoneId: "thanh-van-son", mode: "thuong", sec: 60 },
      },
    ]);
  });
});
