import { readFileSync } from "node:fs";
import { REALMS, breakthroughTarget, gainCultivation } from "@tt/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MIGRATIONS_FOLDER } from "../src/db/migrate.ts";
import { OLD_STAGES, saveToNineStages, toNineStages } from "../src/db/nine-stages.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const exp = (l: number) => REALMS[l]?.expToNext ?? 0;
/** Tổng tu vi đã tích từ Trúc Cơ tầng 1. */
const total = (level: number, inStage: number) =>
  REALMS.slice(9, level).reduce((n, r) => n + r.expToNext, inStage);
/** Tu vi đầy của giai cũ, tức tổng các tầng nó chia ra. */
const fullOf = (i: number) => {
  const [, start = 0, parts = 0] = OLD_STAGES[i] ?? [];
  return REALMS.slice(start, start + parts).reduce((n, r) => n + r.expToNext, 0);
};
/** Mỗi giai cũ: vừa lên, dở dang, và đầy tu vi. */
const CASES = OLD_STAGES.flatMap(([old], i) =>
  [0, 0.3, 0.7, 1].map((k) => ({ i, old, e: Math.floor(fullOf(i) * k) })),
);

describe("đổi 4 giai sang 9 tầng", () => {
  it("không mất tu vi, đầy bình cảnh thì vẫn đột phá được", () => {
    for (const { i, old, e } of CASES) {
      const r = toNineStages({ realm_level: old, cultivation_exp: String(e) });
      const level = Number(r["realm_level"]);
      const left = Number(r["cultivation_exp"]);
      expect(total(level, left), `bậc cũ ${old}, tu vi ${e}`).toBe(total(OLD_STAGES[i]![1], e));
      expect(left).toBeLessThanOrEqual(exp(level));
      // Giai cuối của cảnh giới mà đầy tu vi là đang chờ độ kiếp.
      if (e > 0 && e === fullOf(i) && (old - 9) % 4 === 3 && old < 40)
        expect(breakthroughTarget(level, left, REALMS)?.level).toBe(level + 1);
      expect(gainCultivation(level, left, 0, REALMS).wasted).toBe(0);
    }
  });

  it("Luyện Khí giữ nguyên, bản sao lưu mới không bị đổi lần nữa", () => {
    const row = { realm_level: 8, cultivation_exp: "12" };
    expect(toNineStages(row)).toBe(row);
    const save = { version: 2 } as Parameters<typeof saveToNineStages>[0];
    expect(saveToNineStages(save)).toBe(save);
  });
});

describe.skipIf(!DATABASE_URL)("dữ liệu đã lưu", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("migration đổi tu sĩ, lịch sử trận và nhật ký giống hệt lúc khôi phục bản cũ", async () => {
    const text = readFileSync(`${MIGRATIONS_FOLDER}/0024_chin_tang.sql`, "utf8");
    const rows = await database.db.transaction(async (tx) => {
      const [p] = await tx.execute<{ id: string }>(sql`select id from players`);
      await tx.execute(sql`delete from characters`);
      for (const [n, c] of CASES.entries())
        await tx.execute(sql`insert into characters (player_id, character_id, realm_level, cultivation_exp)
          values (${p?.id}, ${`thu-${n}`}, ${c.old}, ${c.e})`);
      await tx.execute(sql`insert into characters (player_id, character_id, realm_level, cultivation_exp)
        values (${p?.id}, 'luyen-khi', 8, 12)`);
      await tx.execute(sql`insert into event_log (player_id, type, payload)
        values (${p?.id}, 'thu', '{"realmBefore": 8, "realmAfter": 9, "x": 1}'),
          (${p?.id}, 'thu', '{"realmBefore": 38, "realmAfter": 40}'), (${p?.id}, 'thu', '{"x": 2}')`);
      for (const q of text.split("--> statement-breakpoint")) await tx.execute(sql.raw(q));
      return {
        characters: await tx.execute<Record<string, string>>(
          sql`select character_id, realm_level, cultivation_exp::text from characters`,
        ),
        log: await tx.execute<{ payload: unknown }>(
          sql`select payload from event_log where type = 'thu' order by id`,
        ),
      };
    });
    const got = new Map(rows.characters.map((r) => [r["character_id"], r]));
    for (const [n, c] of CASES.entries()) {
      const want = toNineStages({ realm_level: c.old, cultivation_exp: String(c.e) });
      expect(got.get(`thu-${n}`)).toMatchObject(want);
    }
    expect(got.get("luyen-khi")).toMatchObject({ realm_level: 8, cultivation_exp: "12" });
    expect(rows.log.map((r) => r.payload)).toEqual([
      { realmBefore: 8, realmAfter: 9, x: 1 },
      { realmBefore: 75, realmAfter: 80 },
      { x: 2 },
    ]);
  });
});
