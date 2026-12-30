import type { RunResult } from "@tt/shared";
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
};

const DAY = 24 * 3600_000;

describe.skipIf(!DATABASE_URL)("sao lưu và khôi phục", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  let clock = Date.UTC(2026, 11, 20, 12);
  const state = async () => {
    // Phiên bản, thành tích từ lịch sử trận và trận đang chơi không nằm trong bản sao lưu.
    const p = { ...(await call("GET", "/state")).json().data.player };
    delete p.version;
    delete p.records;
    delete p.activeRun;
    // Tiến độ thành tựu đo từ lịch sử trận như records, chỉ số bậc đã nhận được khôi phục.
    for (const a of p.achievements) delete a.progress;
    return p;
  };
  const q = (query: ReturnType<typeof sql>) =>
    database.db.execute<Record<string, string>>(query) as Promise<Record<string, string>[]>;
  const inventory = async () => (await call("GET", "/inventory")).json().data;
  const list = async () =>
    (await call("GET", "/snapshots")).json().data as { id: string; reason: string }[];
  const win = async () => {
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    await call("POST", `/runs/${run.id}/finish`, { result: victory });
  };

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true, now: () => clock });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("tự sao lưu mỗi ngày một bản, hai tab gọi cùng lúc vẫn một bản", async () => {
    await Promise.all([call("GET", "/state"), call("GET", "/state"), call("GET", "/state")]);
    expect(await list()).toHaveLength(1);
    clock += DAY / 2;
    await call("GET", "/state");
    expect(await list()).toHaveLength(1);
    clock += DAY;
    await call("GET", "/state");
    expect((await list()).map((s) => s.reason)).toEqual(["auto", "auto"]);
  });

  it("khôi phục một snapshot thì GET /state trả đúng dữ liệu lúc đó", async () => {
    await win();
    clock += 1000;
    const snap = (await call("POST", "/snapshots")).json().data;
    const before = await state();
    const bag = await inventory();
    await win();
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 99999 } });
    await call("POST", "/meta/upgrade", { nodeId: "linh-mach-goc" });
    expect(await state()).not.toEqual(before);
    clock += 1000;
    const r = await call("POST", `/snapshots/${snap.id}/restore`);
    expect(r.statusCode).toBe(200);
    expect(await state()).toEqual(before);
    expect(await inventory()).toEqual(bag);
    // Bản ngay trước khi khôi phục được giữ lại để quay lại được.
    expect((await list())[0]?.reason).toBe("before-restore");
  });

  it("bản save từ thời linh căn dùng chung: mỗi tu sĩ giữ hệ số tu vi, có hệ của mình", async () => {
    const now = (await call("GET", "/export")).json().data;
    const old = structuredClone(now);
    delete old.sig;
    old.tables.players[0].spirit_root = { elements: ["kim"], rerollsLeft: 0 };
    for (const c of old.tables.characters) delete c.spirit_root;
    expect((await call("POST", "/import", old)).statusCode).toBe(200);
    const roots = (await state()).characters
      .filter((c: { unlocked: boolean }) => c.unlocked)
      .map((c: { spiritRoot: { elements: string[] } }) => c.spiritRoot.elements);
    expect(roots).toEqual([["kim"], ["hoa"]]);
    expect((await call("POST", "/import", now)).statusCode).toBe(200);
  });

  it("không khôi phục khi đang có trận", async () => {
    const [snap] = await list();
    await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" });
    const r = await call("POST", `/snapshots/${snap?.id}/restore`);
    expect(r.json().error.code).toBe("RUN_ALREADY_ACTIVE");
    const active = (await call("GET", "/state")).json().data.player.activeRun;
    await call("POST", `/runs/${active.id}/abandon`, {});
  });

  it("giữ 14 bản mới nhất", async () => {
    for (let i = 0; i < 16; i++) {
      clock += 1000;
      await call("POST", "/snapshots");
    }
    expect(await list()).toHaveLength(14);
  });

  it("xuất rồi nhập lại file save; file sai thì từ chối", async () => {
    const save = (await call("GET", "/export")).json().data;
    expect(save.format).toBe("tt-save");
    expect(save.schema).toBeGreaterThan(0);
    const before = await state();
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 7 } });
    const r = await call("POST", "/import", save);
    expect(r.statusCode).toBe(200);
    expect(await state()).toEqual(before);
    expect((await call("POST", "/import", { format: "khac" })).json().error.code).toBe(
      "BAD_REQUEST",
    );
  });

  // Dựng thêm một database và tạo 16 bản sao lưu nên cần nhiều thời gian hơn trên máy CI chậm.
  it(
    "chơi lại từ đầu như hồ sơ mới, khôi phục lại được cả lịch sử trận",
    { timeout: 20_000 },
    async () => {
      const full = async () => {
        const p = (await call("GET", "/state")).json().data.player;
        delete p.version;
        return p;
      };
      await win();
      await call("POST", "/dev/grant", { currencies: { "linh-thach": 500 } });
      const before = await full();
      const journal = (await call("GET", "/journal")).json().data;
      const bag = await inventory();
      const kept = (await list()).length;
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" });

      expect((await call("POST", "/reset", { name: " " })).statusCode).toBe(400);
      clock += 1000;
      const r = await call("POST", "/reset", { name: "Đạo hữu mới" });
      expect(r.statusCode).toBe(200);
      const fresh = await full();
      // Giống hệt hồ sơ vừa tạo ở một database trống, trừ linh căn (ngẫu nhiên).
      const other = await freshDatabase();
      try {
        const otherCall = await loggedInClient(other.db);
        const created = (await otherCall("POST", "/player", { name: "Đạo hữu mới" })).json().data
          .player;
        delete created.version;
        type Root = { spiritRoot: { rerollsLeft: number } | null };
        const plain = (p: { characters: Root[] }) => ({
          ...p,
          characters: p.characters.map((c) => ({
            ...c,
            spiritRoot: c.spiritRoot && { rerollsLeft: c.spiritRoot.rerollsLeft },
          })),
        });
        expect(plain(fresh)).toEqual(plain(created));
      } finally {
        await other.drop();
      }
      const newJournal = (await call("GET", "/journal")).json().data as { type: string }[];
      expect(newJournal.map((e) => e.type)).toEqual(["player.created"]);
      expect((await call("POST", "/characters/kiem-tu/spirit-root/reroll")).statusCode).toBe(200);

      // Bản trước khi chơi lại không bị các bản sau đẩy đi.
      for (let i = 0; i < 16; i++) {
        clock += 1000;
        await call("POST", "/snapshots");
      }
      const after = await list();
      expect(after).toHaveLength(15);
      expect(kept).toBeLessThanOrEqual(14);
      const snap = after.find((s) => s.reason === "before-reset");
      for (let i = 0; i < 2; i++) {
        clock += 1000;
        expect((await call("POST", `/snapshots/${snap?.id}/restore`)).statusCode).toBe(200);
        expect(await full()).toEqual(before);
      }
      expect(await inventory()).toEqual(bag);
      const back = (await call("GET", "/journal")).json().data as { id: number }[];
      for (const e of journal) expect(back.filter((x) => x.id === e.id)).toEqual([e]);
    },
  );

  it("xóa hết bản sao lưu: tiến trình giữ nguyên, người khác không mất bản nào", async () => {
    const [a] = await q(
      sql`insert into accounts (google_sub) values ('nguoi-khac') returning id::text`,
    );
    const [other] = await q(
      sql`insert into players (account_id, name, spirit_root)
          values (${a?.id}, 'Người khác', '{}'::jsonb) returning id::text`,
    );
    await q(
      sql`insert into snapshots (player_id, reason, data) values (${other?.id}, 'manual', '{}'::jsonb)`,
    );
    const before = await state();
    const kept = (await list()).length;
    expect(kept).toBeGreaterThan(1);
    const r = await call("POST", "/snapshots/clear");
    expect(r.json().data).toEqual({ deleted: kept });
    expect(await list()).toEqual([]);
    const left = await q(sql`select player_id::text as p from snapshots`);
    expect(left.map((x) => x.p)).toEqual([other?.id]);
    // Các test sau sửa thẳng bảng players nên chỉ để lại một hồ sơ.
    await q(sql`delete from players where id = ${other?.id}`);
    // Lần mở game kế tiếp tự lưu lại tiến trình đang chơi.
    expect(await state()).toEqual(before);
    expect((await list()).map((s) => s.reason)).toEqual(["auto"]);
  });

  it("số lớn hơn 2^53 không bị làm tròn khi sao lưu và khôi phục", async () => {
    const big = "12345678901234567890";
    const money = "98765432109876543210";
    await q(sql`update players set cultivation_exp = ${big}`);
    await q(sql`update currencies set amount = ${money} where code = 'linh-thach'`);
    const save = (await call("GET", "/export")).json().data;
    expect(save.tables.players[0].cultivation_exp).toBe(big);
    const snap = (await call("POST", "/snapshots")).json().data;
    await q(sql`update players set cultivation_exp = 1`);
    await q(sql`update currencies set amount = 1 where code = 'linh-thach'`);
    await call("POST", `/snapshots/${snap.id}/restore`);
    const [p] = await q(sql`select cultivation_exp::text as e from players`);
    const [c] = await q(sql`select amount::text as a from currencies where code = 'linh-thach'`);
    expect(p?.e).toBe(big);
    expect(c?.a).toBe(money);
  });

  it("bản cũ thiếu cột mới vẫn khôi phục được", async () => {
    const save = (await call("GET", "/export")).json().data;
    for (const row of save.tables.players) {
      delete row.alchemy_exp;
      delete row.dao_seeds;
    }
    for (const row of save.tables.characters) delete row.dao_heart;
    expect((await call("POST", "/import", save)).statusCode).toBe(200);
    const st = (await call("GET", "/state")).json().data.player;
    expect(st.characters.length).toBe(12);
  });

  it("bản save từ khi mọi tu sĩ dùng chung cảnh giới: chép sang từng tu sĩ đã mở", async () => {
    const save = (await call("GET", "/export")).json().data;
    Object.assign(save.tables.players[0], {
      realm_level: 9,
      cultivation_exp: "123",
      dao_seeds: ["dan-khi-dao-co"],
    });
    const { player_id } = save.tables.currencies[0];
    save.tables.techniques = [
      { player_id, technique_id: "hau-tho-quyet", quality: "pham", layer: 2, equipped: true },
      { player_id, technique_id: "canh-kim-quyet", quality: "pham", layer: 1, equipped: false },
    ].map((t) => ({ ...t, learned_at: "2026-12-24T00:00:00Z" }));
    const added = ["realm_level", "cultivation_exp", "dao_seeds", "techniques"];
    save.tables.characters = save.tables.characters.map((row: object) =>
      Object.fromEntries(Object.entries(row).filter(([k]) => !added.includes(k))),
    );
    expect((await call("POST", "/import", save)).statusCode).toBe(200);
    const { characters } = (await call("GET", "/state")).json().data.player;
    for (const c of characters)
      expect(c).toMatchObject(
        c.unlocked
          ? {
              realmLevel: 9,
              cultivationExp: 123,
              daoSeeds: ["dan-khi-dao-co"],
              techniques: ["hau-tho-quyet"],
            }
          : { realmLevel: 0, cultivationExp: 0, daoSeeds: [], techniques: [] },
      );
  });

  it("bản save từ khi cảnh giới có 4 giai: đổi sang tầng tương ứng", async () => {
    const save = (await call("GET", "/export")).json().data;
    save.version = 1;
    const row = save.tables.characters.find(
      (c: { character_id: string }) => c.character_id === "kiem-tu",
    );
    // Kết Đan Trung kỳ, được 3000 trên 4850.
    Object.assign(row, { realm_level: 14, cultivation_exp: "3000" });
    expect((await call("POST", "/import", save)).statusCode).toBe(200);
    const kiem = (await state()).characters.find((c: { id: string }) => c.id === "kiem-tu");
    expect(kiem).toMatchObject({ realmLevel: 21, cultivationExp: 585 });
  });
});
