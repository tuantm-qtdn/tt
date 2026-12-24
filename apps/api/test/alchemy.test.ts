import { PET_EGG, type RunResult } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, players } from "../src/db/schema.ts";
import { loggedInClient } from "./helpers/app.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const victory: RunResult = {
  status: "victory",
  survivedSec: 960,
  kills: 3800,
  elitesKilled: 4,
  bossKilled: true,
  chestsOpened: 0,
  level: 42,
  finalSkills: [{ id: "ngu-kiem", level: 8 }],
  damageBySkill: { "ngu-kiem": 500000 },
};

describe.skipIf(!DATABASE_URL)("luyện đan qua server", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let call: Awaited<ReturnType<typeof loggedInClient>>;
  const state = async () => (await call("GET", "/state")).json().data.player;
  const qty = async (code: string, quality = "pham") =>
    (await state()).stacks.find(
      (s: { code: string; quality: string }) => s.code === code && s.quality === quality,
    )?.qty ?? 0;
  const grant = (stacks: { code: string; quality: string; qty: number }[]) =>
    call("POST", "/dev/grant", { stacks });
  const errCode = (r: { json: () => { error?: { code: string } } }) => r.json().error?.code;

  beforeAll(async () => {
    database = await freshDatabase();
    call = await loggedInClient(database.db, { devRoutes: true });
    await call("POST", "/player", { name: "Tuấn" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("trận rơi thảo dược", async () => {
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    const out = (await call("POST", `/runs/${run.id}/finish`, { result: victory })).json().data;
    const herbs = out.stacks.filter(
      (s: { code: string }) => !s.code.startsWith("bi-tich-") && s.code !== PET_EGG,
    );
    // 16 phút / 3 + 4 tinh anh + 2 thắng = 11 cây.
    const count = (boss: boolean) =>
      herbs
        .filter((s: { code: string }) => (s.code === "loi-am-thao") === boss)
        .reduce((a: number, s: { qty: number }) => a + s.qty, 0);
    expect(count(false)).toBe(11);
    // Boss chắc rơi 2 Lôi Âm Thảo, mỗi tinh anh có thể thêm một.
    expect(count(true)).toBeGreaterThanOrEqual(2);
    expect(count(true)).toBeLessThanOrEqual(6);
  });

  it("thiếu thảo dược thì báo lỗi, không trừ gì", async () => {
    await database.db.update(players).set({ alchemyExp: 0 });
    await grant([{ code: "linh-chi", quality: "pham", qty: 1 }]);
    const before = await qty("linh-chi");
    const res = await call("POST", "/alchemy/craft", {
      recipeId: "tu-khi-dan",
      herbs: { "linh-chi": "pham", "hoang-tinh": "pham" },
      times: 50,
    });
    expect(errCode(res)).toBe("NOT_ENOUGH_HERBS");
    expect(await qty("linh-chi")).toBe(before);
  });

  it("luyện nhiều mẻ: trừ đúng thảo dược, ra đan, tăng kinh nghiệm Đan thuật", async () => {
    await grant([
      { code: "linh-chi", quality: "pham", qty: 20 },
      { code: "hoang-tinh", quality: "pham", qty: 10 },
    ]);
    const lc = await qty("linh-chi");
    const ht = await qty("hoang-tinh");
    const r = (
      await call("POST", "/alchemy/craft", {
        recipeId: "tu-khi-dan",
        herbs: { "linh-chi": "pham", "hoang-tinh": "pham" },
        times: 5,
      })
    ).json().data;
    expect(r.succeeded + r.failed).toBe(5);
    expect(r.chance).toBeCloseTo(0.85);
    expect(await qty("linh-chi")).toBe(lc - 10);
    expect(await qty("hoang-tinh")).toBe(ht - 5);
    const made = r.pills.reduce((a: number, p: { qty: number }) => a + p.qty, 0);
    expect(made).toBe(r.succeeded);
    expect((await state()).alchemyExp).toBe(5 * 15);
  });

  it("lò chưa có thì NO_FURNACE", async () => {
    const res = await call("POST", "/alchemy/craft", {
      recipeId: "tu-khi-dan",
      herbs: { "linh-chi": "pham", "hoang-tinh": "pham" },
      furnace: "huyen",
    });
    expect(errCode(res)).toBe("NO_FURNACE");
  });

  it("tu vi đan cộng tu vi và đan độc; trận xong đan độc giảm một nấc", async () => {
    await database.db.update(characters).set({ realmLevel: 0, cultivationExp: "0" });
    await database.db.update(players).set({ pillToxicity: 0 });
    await grant([{ code: "tu-khi-dan", quality: "pham", qty: 3 }]);
    const r = (
      await call("POST", "/pills/use", {
        characterId: "kiem-tu",
        code: "tu-khi-dan",
        quality: "pham",
        qty: 3,
      })
    ).json().data;
    expect(r).toMatchObject({ kind: "cultivation", used: 3, toxicity: 3 });
    expect(r.cultivationExp).toBeGreaterThan(0);
    expect((await state()).pillToxicity).toBe(3);
    const run = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    await call("POST", `/runs/${run.id}/abandon`, {});
    expect((await state()).pillToxicity).toBe(2);
  });

  it("buff đan có trong POST /runs và hết sau đúng số trận", async () => {
    await grant([{ code: "phong-hanh-dan", quality: "pham", qty: 1 }]);
    const r = (
      await call("POST", "/pills/use", {
        characterId: "kiem-tu",
        code: "phong-hanh-dan",
        quality: "pham",
      })
    ).json().data;
    expect(r.buff).toEqual({ code: "phong-hanh-dan", value: 8, runsLeft: 2 });
    for (let i = 0; i < 2; i++) {
      const run = (
        await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
      ).json().data;
      expect(run.buffs).toContainEqual({ code: "phong-hanh-dan", value: 8 });
      expect(run.stats.mods.moveSpeed).toBeGreaterThanOrEqual(8);
      await call("POST", `/runs/${run.id}/abandon`, {});
    }
    const third = (
      await call("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect(third.buffs).toEqual([]);
    await call("POST", `/runs/${third.id}/abandon`, {});
  });

  it("đan đột phá không dùng trực tiếp; tẩy tủy cần Thiên phẩm; hết đan thì NO_PILL", async () => {
    expect(
      errCode(
        await call("POST", "/pills/use", {
          characterId: "kiem-tu",
          code: "truc-co-dan",
          quality: "pham",
        }),
      ),
    ).toBe("PILL_NOT_USABLE");
    await grant([
      { code: "tay-tuy-dan", quality: "dia", qty: 1 },
      { code: "tay-tuy-dan", quality: "thien", qty: 1 },
    ]);
    expect(
      errCode(
        await call("POST", "/pills/use", {
          characterId: "kiem-tu",
          code: "tay-tuy-dan",
          quality: "dia",
        }),
      ),
    ).toBe("QUALITY_TOO_LOW");
    const r = (
      await call("POST", "/pills/use", {
        characterId: "kiem-tu",
        code: "tay-tuy-dan",
        quality: "thien",
      })
    ).json().data;
    expect(r.kind).toBe("reroot");
    expect((await state()).spiritRoot.elements).toEqual(r.spiritRoot);
    expect(
      errCode(
        await call("POST", "/pills/use", {
          characterId: "kiem-tu",
          code: "tay-tuy-dan",
          quality: "thien",
        }),
      ),
    ).toBe("NO_PILL");
  });
});
