import { readFileSync } from "node:fs";
import { REALMS, breakthroughTarget } from "@tt/shared";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MIGRATIONS_FOLDER } from "../src/db/migrate.ts";
import { STAGE_PARTS, saveToNineStages, toNineStages } from "../src/db/nine-stages.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const OLD = [...new Map(STAGE_PARTS.map((r) => [r[0], r[1]]))];
/** Mỗi bậc cũ: vừa lên, dở dang, và đầy tu vi. Đỉnh thì không tích tu vi. */
const CASES = OLD.flatMap(([old, full]) =>
  (old === 40 ? [0] : [0, 0.3, 0.7, 1]).map((k) => ({ old, full, e: Math.floor(full * k) })),
);
const at = (old: number, e: number) => {
  const r = toNineStages({ realm_level: old, cultivation_exp: String(e) });
  return { level: Number(r["realm_level"]), exp: Number(r["cultivation_exp"]) };
};

describe("đổi 4 giai sang 9 tầng", () => {
  it("bảng khớp tu vi các tầng, đủ 81 tầng", () => {
    expect(STAGE_PARTS.map((r) => r[3])).toEqual(REALMS.map((r) => r.level));
    for (const [, , sum, level, low, high] of STAGE_PARTS)
      expect((high ?? sum) - low).toBe(REALMS[level]?.expToNext);
  });

  it("bốn giai thành tầng 1, 3, 5, 7; Độ Kiếp là 1, 4, 7, 9; Luyện Khí giữ tầng", () => {
    expect([0, 8].map((o) => at(o, 0).level)).toEqual([0, 8]);
    expect([13, 14, 15, 16].map((o) => at(o, 0).level)).toEqual([18, 20, 22, 24]);
    expect([37, 38, 39, 40].map((o) => at(o, 0).level)).toEqual([72, 75, 78, 80]);
  });

  it("tu vi không vượt tầng, đầy bình cảnh thì vẫn đột phá được", () => {
    for (const { old, full, e } of CASES) {
      const now = at(old, e);
      expect(now.exp).toBeLessThanOrEqual(REALMS[now.level]!.expToNext);
      expect(now.level).toBeGreaterThanOrEqual(at(old, 0).level);
      // Bậc cuối của cảnh giới mà đầy tu vi là đang chờ độ kiếp.
      if (e === full && (old === 8 || (old > 9 && (old - 9) % 4 === 3)))
        expect(breakthroughTarget(now.level, now.exp, REALMS)?.level).toBe(now.level + 1);
    }
  });

  it("bản sao lưu mới không bị đổi lần nữa", () => {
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
    expect(rows.log.map((r) => r.payload)).toEqual([
      { realmBefore: 8, realmAfter: 9, x: 1 },
      { realmBefore: 75, realmAfter: 80 },
      { x: 2 },
    ]);
  });
});
