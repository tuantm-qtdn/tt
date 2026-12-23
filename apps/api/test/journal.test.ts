import type { RunResult } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eventLog, players } from "../src/db/schema.ts";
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

describe.skipIf(!DATABASE_URL)("Nhật ký qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const win = async (sec: number) => {
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    await call("POST", `/runs/${run.id}/finish`, { result: { ...victory, survivedSec: sec } });
  };

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("ghi kỷ lục mới: lần đầu phá đảo, nhanh hơn; chậm hơn thì không", async () => {
    await win(960);
    await win(1000);
    await win(950);
    const j = (await call("GET", "/journal")).json().data as {
      type: string;
      payload: Record<string, unknown>;
    }[];
    const recs = j.filter((e) => e.type === "record.new");
    expect(recs.map((r) => [r.payload.firstClear, r.payload.timeSec])).toEqual([
      [false, 950],
      [true, 960],
    ]);
    // Mới trước, không có run.started.
    expect(j[0]?.type).toBe("run.finished");
    expect(j.some((e) => e.type === "run.started")).toBe(false);
  });

  it("chỉ trả 100 sự kiện gần nhất", async () => {
    const [p] = await database.db.select().from(players);
    if (!p) throw new Error("chưa có người chơi");
    await database.db.insert(eventLog).values(
      Array.from({ length: 150 }, (_, i) => ({
        playerId: p.id,
        type: "meta.upgraded",
        payload: { i },
      })),
    );
    const j = (await call("GET", "/journal")).json().data;
    expect(j).toHaveLength(100);
  });
});
