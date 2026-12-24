import {
  GAME_DATA,
  type ItemView,
  Rng,
  type RunResult,
  computeStats,
  generateItem,
  statsInputOf,
} from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { items, players } from "../src/db/schema.ts";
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

describe.skipIf(!DATABASE_URL)("trang bị qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const sword = (seed: string, quality: "pham" | "dia" = "pham") =>
    generateItem(Rng.fromSeed(seed), { templateId: "thiet-kiem", quality, itemLevel: 0 });
  const insert = async (seed: string, quality: "pham" | "dia" = "pham") => {
    const [p] = await database.db.select().from(players);
    const g = sword(seed, quality);
    const [row] = await database.db
      .insert(items)
      .values({ playerId: p!.id, ...g, talent: g.talent })
      .returning();
    return row!.id;
  };
  const startStats = async (characterId = "kiem-tu") => {
    const run = (await call("POST", "/runs", { zoneId: "thanh-van-son", characterId })).json().data;
    await call("POST", `/runs/${run.id}/abandon`, {});
    return run.stats;
  };

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db);
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("thắng trận thì đồ rơi vào túi, lọc được theo nhóm và phẩm", async () => {
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    expect(out.items.length).toBeGreaterThanOrEqual(2);
    const all = (await call("GET", "/inventory")).json().data;
    expect(all.map((i: { id: string }) => i.id).sort()).toEqual(
      out.items.map((i: { id: string }) => i.id).sort(),
    );
    const slot = all[0].slot;
    const bySlot = (await call("GET", `/inventory?slot=${slot}`)).json().data;
    expect(bySlot.every((i: { slot: string }) => i.slot === slot)).toBe(true);
    expect((await call("GET", "/inventory?slot=khong-co")).statusCode).toBe(400);
  });

  it("mặc đồ thì chỉ số trả về ở POST /runs đổi đúng", async () => {
    const bare = await startStats();
    const id = await insert("kiem-1", "dia");
    const res = await call("POST", "/characters/kiem-tu/equip", { itemId: id });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.map((i: { id: string }) => i.id)).toEqual([id]);
    const worn = await startStats();
    const g = sword("kiem-1", "dia");
    const player = (await call("GET", "/state")).json().data.player;
    // Trận thắng ở beforeAll đã xong vài thử thách Đạo tâm của Kiếm tu.
    const {
      realmLevel,
      daoTam: done,
      spiritRoot,
    } = player.characters.find((c: { id: string }) => c.id === "kiem-tu");
    const expected = computeStats(
      {
        characterId: "kiem-tu",
        spiritRoot: spiritRoot.elements,
        realmLevel,
        buffs: [],
        daoTam: { characterId: "kiem-tu", done },
        gear: [
          {
            templateId: g.templateId,
            enhanceLevel: 0,
            main: g.main,
            affixes: g.affixes,
            talent: g.talent,
          },
        ],
      },
      GAME_DATA,
    );
    expect(worn).toMatchObject({ atk: expected.atk, crit: expected.crit, maxHp: expected.maxHp });
    expect(worn.atk).toBeGreaterThan(bare.atk);
    // Hỏa pháp tu chưa đánh trận nào, không mặc gì: chỉ số gốc của người mới nhập đạo.
    const hoa = player.characters.find((c: { id: string }) => c.id === "hoa-phap-tu");
    const input = {
      characterId: "hoa-phap-tu",
      spiritRoot: hoa.spiritRoot.elements,
      realmLevel: 0,
      buffs: [],
    };
    expect((await startStats("hoa-phap-tu")).atk).toBe(computeStats(input, GAME_DATA).atk);
  });

  it("bảng chỉ số dựng từ GET /state và túi đồ khớp với POST /runs", async () => {
    const player = (await call("GET", "/state")).json().data.player;
    const gear = (await call("GET", "/inventory"))
      .json()
      .data.filter((i: ItemView) => i.equippedBy === "kiem-tu");
    expect(gear.length).toBeGreaterThan(0);
    const sheet = computeStats(statsInputOf(player, "kiem-tu", gear), GAME_DATA);
    expect(JSON.parse(JSON.stringify(sheet))).toEqual(await startStats());
  });

  it("một món chỉ được một tu sĩ mặc; mặc món khác cùng nhóm thì món cũ về túi", async () => {
    const [first] = (await call("GET", "/inventory?slot=weapon"))
      .json()
      .data.filter((i: { equippedBy: string | null }) => i.equippedBy === "kiem-tu");
    const taken = await call("POST", "/characters/hoa-phap-tu/equip", { itemId: first.id });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toMatchObject({ error: { code: "ITEM_IN_USE" } });

    const other = await insert("kiem-2");
    const worn = (await call("POST", "/characters/kiem-tu/equip", { itemId: other })).json().data;
    expect(worn.map((i: { id: string }) => i.id)).toEqual([other]);
    const inv = (await call("GET", "/inventory")).json().data;
    expect(inv.find((i: { id: string }) => i.id === first.id).equippedBy).toBeNull();
  });

  it("tháo đồ, khóa đồ, đồ không có thì 404", async () => {
    const worn = (await call("POST", "/characters/kiem-tu/unequip", { slot: "weapon" })).json()
      .data;
    expect(worn).toEqual([]);
    const id = await insert("kiem-3");
    const locked = (await call("POST", `/items/${id}/lock`, { locked: true })).json().data;
    expect(locked.locked).toBe(true);
    expect((await call("POST", "/items/khong-co/lock", { locked: true })).statusCode).toBe(404);
    expect(
      (
        await call("POST", "/characters/kiem-tu/equip", {
          itemId: "00000000-0000-4000-8000-000000000000",
        })
      ).statusCode,
    ).toBe(404);
    expect((await call("POST", "/characters/the-tu/equip", { itemId: id })).statusCode).toBe(403);
  });
});
