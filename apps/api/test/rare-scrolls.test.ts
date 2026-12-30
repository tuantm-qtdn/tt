import { GAME_DATA, rareBooks, type RunResult, scrollCode } from "@tt/shared";
import { desc } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { players, runs, techniques, zoneProgress } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const ZONE = "hon-don-hai";
const books = rareBooks("hon-don").map((t) => t.id);

const won: RunResult = {
  status: "victory",
  survivedSec: 1260,
  kills: 3000,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 5,
  level: 42,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: { "ngu-kiem": 500000 },
};

describe.skipIf(!DATABASE_URL)("bí tịch vô cùng hiếm qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  let playerId: string;

  const play = async (zoneId: string, result: RunResult) => {
    const run = (await call("POST", "/runs", { zoneId, characterId: "kiem-tu" })).json().data;
    const res = await call("POST", `/runs/${run.id}/finish`, { result });
    expect(res.statusCode, res.body).toBe(200);
    return res.json().data;
  };

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
    const [p] = await database.db.select().from(players);
    playerId = p!.id;
    await database.db.insert(zoneProgress).values(
      GAME_DATA.zones.map((z) => ({
        playerId,
        zoneId: z.id,
        mode: "thuong",
        cleared: true,
        bestKills: 0,
      })),
    );
  });
  afterAll(async () => {
    await database?.drop();
  });

  /** Một trận cũ đã kết thúc với số lần trượt cho trước. */
  const past = (rareMisses: object | null, hoursAgo: number) =>
    database.db.insert(runs).values({
      playerId,
      zoneId: ZONE,
      mode: "thuong",
      characterId: "kiem-tu",
      seed: "cu",
      status: "victory",
      outcome: { rareMisses },
      startedAt: new Date(Date.now() - hoursAgo * 3600_000),
      endedAt: new Date(),
    });

  it("tới lần chắc chắn thì rơi quyển chưa có, đếm lại từ đầu", async () => {
    await past({ "quang-am": 0, "hon-don": 249 }, 5);
    // Trận không tính (thua, giới thấp) nằm giữa không làm mất số đếm.
    await past(null, 4);
    await database.db
      .insert(techniques)
      .values(books.slice(0, 2).map((techniqueId) => ({ playerId, techniqueId, quality: "tien" })));
    const out = await play(ZONE, won);
    expect(out.rareMisses["hon-don"]).toBe(0);
    expect(out.stacks.map((s: { code: string }) => s.code)).toContain(scrollCode(books[2]!));
  });

  it("chưa hạ boss hoặc giới thấp thì không tính", async () => {
    const dead: RunResult = { ...won, status: "dead", bossKilled: false, survivedSec: 600 };
    expect(
      (await play(ZONE, { ...dead, level: 10, kills: 500, chestsOpened: 0, elitesKilled: 0 }))
        .rareMisses,
    ).toBeNull();
    expect((await play("thanh-van-son", { ...won, survivedSec: 960 })).rareMisses).toBeNull();
    const [last] = await database.db.select().from(runs).orderBy(desc(runs.endedAt));
    expect(last?.status).toBe("victory");
  });
});
