import { GAME_DATA, PET_EGG, pendingDaoSeeds, type RunResult } from "@tt/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { characters, furnaces, players } from "../src/db/schema.ts";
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
    // Lò đất hệ thổ, hợp Hoàng Tinh nên thêm 6%.
    expect(r.chance).toBeCloseTo(0.91);
    expect(await qty("linh-chi")).toBe(lc - 10);
    expect(await qty("hoang-tinh")).toBe(ht - 5);
    const made = r.pills.reduce((a: number, p: { qty: number }) => a + p.qty, 0);
    expect(made).toBe(r.succeeded);
    expect((await state()).alchemyExp).toBe(5 * 15);
  });

  it("ghép thảo dược: trừ 3 cây được 1 cây phẩm trên, thiếu hoặc kịch phẩm thì báo lỗi", async () => {
    await grant([
      { code: "linh-chi", quality: "dia", qty: 7 },
      { code: "linh-chi", quality: "than", qty: 3 },
    ]);
    const fuse = (quality: string, times: number, code = "linh-chi") =>
      call("POST", "/herbs/fuse", { code, quality, times });
    const [dia, thien] = [await qty("linh-chi", "dia"), await qty("linh-chi", "thien")];
    expect(errCode(await fuse("dia", 100))).toBe("NOT_ENOUGH_HERBS");
    expect(errCode(await fuse("than", 1))).toBe("BAD_REQUEST");
    expect(errCode(await fuse("dia", 1, "tu-khi-dan"))).toBe("BAD_REQUEST");
    expect((await fuse("dia", 2)).json().data).toEqual({
      code: "linh-chi",
      used: 6,
      quality: "thien",
      qty: 2,
    });
    expect(await qty("linh-chi", "dia")).toBe(dia - 6);
    expect(await qty("linh-chi", "thien")).toBe(thien + 2);
  });

  it("đan văn: nằm riêng trong kho, buff mạnh hơn và thay buff thường cùng loại", async () => {
    await grant([
      { code: "phong-hanh-dan", quality: "pham", qty: 1 },
      { code: "phong-hanh-dan-dan-van", quality: "pham", qty: 1 },
    ]);
    const use = async (code: string) =>
      (await call("POST", "/pills/use", { characterId: "kiem-tu", code, quality: "pham" })).json()
        .data.buff;
    const plain = await use("phong-hanh-dan");
    const strong = await use("phong-hanh-dan-dan-van");
    expect(strong.value).toBeCloseTo(plain.value * 1.5);
    expect(strong.code).toBe("phong-hanh-dan");
    const mine = (await state()).buffs.filter((b: { code: string }) => b.code === strong.code);
    expect(mine).toHaveLength(1);
    expect(mine[0].value).toBe(strong.value);
    expect(await qty("phong-hanh-dan-dan-van")).toBe(0);
  });

  it("đan lô: chưa phá đảo thì chưa có, phá đảo lần đầu thì boss rơi", async () => {
    const list = async () => (await state()).furnaces;
    expect(await list()).toEqual([{ id: "lo-dat-nung", level: 1, active: true }]);
    expect(errCode(await call("POST", "/furnaces/lo-dong-xanh/use"))).toBe("NO_FURNACE");
    expect(errCode(await call("POST", "/furnaces/lo-dong-xanh/upgrade"))).toBe("NO_FURNACE");

    // Lên Trúc Cơ thì phải chọn Đạo chủng trước khi vào trận.
    const seedId = pendingDaoSeeds([], 9, GAME_DATA)[0]?.seeds[0]?.id ?? "";
    await database.db.update(characters).set({ realmLevel: 9, daoSeeds: [seedId] });
    const clear = async () => {
      const start = await call("POST", "/runs", {
        zoneId: "van-doc-trach",
        characterId: "kiem-tu",
      });
      const id = start.json().data.id;
      return (await call("POST", `/runs/${id}/finish`, { result: victory })).json().data;
    };
    // Trận thắng ở test đầu đã rơi ngẫu nhiên một đan phương, có thể đúng cái này: bỏ đi cho chắc.
    await database.db.update(players).set({ recipes: [] });
    expect((await state()).recipes).not.toContain("cuong-luc-dan");
    const locked = await call("POST", "/alchemy/craft", {
      recipeId: "cuong-luc-dan",
      herbs: { "huyet-sam": "pham", "kim-tuyen-hoa": "pham" },
    });
    expect(errCode(locked)).toBe("RECIPE_UNKNOWN");
    const known = (await state()).recipes.length;
    const first = await clear();
    expect(first.furnace).toBe("lo-dong-xanh");
    // Phá đảo lần đầu chắc chắn có đan phương mới, học luôn.
    expect(first.recipe).not.toBeNull();
    expect((await state()).recipes).toContain(first.recipe);
    expect((await state()).recipes).toHaveLength(known + 1);
    expect((await clear()).furnace).toBeNull();
    expect(await list()).toEqual([
      { id: "lo-dat-nung", level: 1, active: true },
      { id: "lo-dong-xanh", level: 1, active: false },
    ]);
  });

  it("chọn và nâng đan lô: trừ đúng giá, mẻ luyện dùng lô đang chọn", async () => {
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 1000, "tinh-thiet": 7 } });
    expect(errCode(await call("POST", "/furnaces/lo-dong-xanh/upgrade"))).toBe(
      "NOT_ENOUGH_CURRENCY",
    );
    await call("POST", "/dev/grant", { currencies: { "linh-thach": 1100, "tinh-thiet": 13 } });
    expect((await call("POST", "/furnaces/lo-dong-xanh/upgrade")).json().data.level).toBe(2);
    expect((await state()).currencies).toMatchObject({ "linh-thach": 100, "tinh-thiet": 5 });

    await call("POST", "/furnaces/lo-dong-xanh/use");
    const own = (await state()).furnaces;
    expect(own.filter((f: { active: boolean }) => f.active)).toEqual([
      { id: "lo-dong-xanh", level: 2, active: true },
    ]);
    await database.db.update(players).set({ alchemyExp: 0 });
    await grant([
      { code: "linh-chi", quality: "pham", qty: 2 },
      { code: "hoang-tinh", quality: "pham", qty: 1 },
    ]);
    const r = await call("POST", "/alchemy/craft", {
      recipeId: "tu-khi-dan",
      herbs: { "linh-chi": "pham", "hoang-tinh": "pham" },
    });
    // 85% gốc, lô cấp 2 thêm 4%, cùng hệ mộc với Linh Chi thêm 6%.
    expect(r.json().data.chance).toBeCloseTo(0.95);

    await database.db.update(furnaces).set({ level: 5 });
    expect(errCode(await call("POST", "/furnaces/lo-dong-xanh/upgrade"))).toBe("FURNACE_MAX");
  });

  it("tu vi đan cộng tu vi và đan độc; trận xong đan độc giảm một nấc", async () => {
    await database.db.update(characters).set({ realmLevel: 0, cultivationExp: "0", daoSeeds: [] });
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
    const before = await state();
    const r = (
      await call("POST", "/pills/use", {
        characterId: "kiem-tu",
        code: "tay-tuy-dan",
        quality: "thien",
      })
    ).json().data;
    expect(r.kind).toBe("reroot");
    const rootOf = (p: { characters: { id: string; spiritRoot: unknown }[] }, id: string) =>
      p.characters.find((c) => c.id === id)?.spiritRoot;
    const after = await state();
    expect(rootOf(after, "kiem-tu")).toMatchObject({ elements: r.spiritRoot });
    expect(rootOf(after, "hoa-phap-tu")).toEqual(rootOf(before, "hoa-phap-tu"));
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
