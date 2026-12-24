import {
  activeFurnace,
  ALCHEMY_RULES,
  BREAKTHROUGH_RULES,
  type CraftRequest,
  type CraftResult,
  craft,
  craftChance,
  type FuseHerbRequest,
  type FuseHerbResult,
  furnaceBonus,
  fusedQuality,
  knownRecipes,
  gainCultivation,
  GAME_DATA,
  pillBuffValue,
  pillCode,
  pillCultivation,
  pillOf,
  pillToxicity,
  QUALITIES,
  type QualityId,
  REALMS,
  Rng,
  type UsePillRequest,
  type UsePillResult,
} from "@tt/shared";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { buffs, eventLog, players, stacks } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { unlockedCharacter, updateCharacter } from "./characters.ts";
import { listFurnaces } from "./furnaces.ts";
import { newSpiritRoot, spiritRootOf } from "./spirit-root.ts";
import { lockPlayer, type Tx } from "./runs.ts";

const tier = (q: string) => QUALITIES.find((x) => x.id === q)?.tier ?? 0;

/** Trừ `qty` khỏi một dòng kho chồng; không đủ thì trả false và không trừ. */
export async function takeStack(
  tx: Tx,
  playerId: string,
  code: string,
  quality: string,
  qty: number,
) {
  const [row] = await tx
    .update(stacks)
    .set({ qty: sql`${stacks.qty} - ${qty}` })
    .where(
      and(
        eq(stacks.playerId, playerId),
        eq(stacks.code, code),
        eq(stacks.quality, quality),
        sql`${stacks.qty} >= ${qty}`,
      ),
    )
    .returning();
  return Boolean(row);
}

export async function addStacks(
  tx: Tx,
  playerId: string,
  list: readonly { code: string; quality: QualityId; qty: number }[],
): Promise<void> {
  for (const d of list) {
    if (d.qty <= 0) continue;
    await tx
      .insert(stacks)
      .values({ playerId, ...d })
      .onConflictDoUpdate({
        target: [stacks.playerId, stacks.code, stacks.quality],
        set: { qty: sql`${stacks.qty} + excluded.qty` },
      });
  }
}

/** POST /alchemy/craft (mục 1.7): luyện ngay `times` mẻ, thất bại mất nguyên liệu. */
export async function craftPills(db: Db, req: CraftRequest, seed: string): Promise<CraftResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const recipe = GAME_DATA.recipes.find((r) => r.id === req.recipeId);
    if (!recipe) throw new AppError("BAD_REQUEST", 400, `Không có đan phương "${req.recipeId}"`);
    if (!knownRecipes(p.recipes).includes(recipe.id))
      throw new AppError("RECIPE_UNKNOWN", 409, `Chưa có đan phương ${recipe.name}`);
    for (const h of recipe.herbs)
      if (!req.herbs[h.herb])
        throw new AppError("BAD_REQUEST", 400, `Chưa chọn phẩm cho thảo dược "${h.herb}"`);

    const used = activeFurnace(await listFurnaces(tx, p));
    const furnace = furnaceBonus(used.id, used.level, recipe);

    for (const h of recipe.herbs) {
      const quality = req.herbs[h.herb] ?? "pham";
      if (!(await takeStack(tx, p.id, h.herb, quality, h.qty * req.times))) {
        const name = GAME_DATA.herbs.find((x) => x.id === h.herb)?.name ?? h.herb;
        throw new AppError("NOT_ENOUGH_HERBS", 409, `Không đủ ${name} cho ${req.times} mẻ`);
      }
    }

    const out = craft(Rng.fromSeed(seed), {
      recipe,
      herbQualities: req.herbs,
      furnace,
      alchemyExp: p.alchemyExp,
      times: req.times,
    });
    await addStacks(
      tx,
      p.id,
      out.pills.map((x) => ({
        code: pillCode(recipe.id, x.pattern),
        quality: x.quality,
        qty: x.qty,
      })),
    );
    await tx
      .update(players)
      .set({ alchemyExp: p.alchemyExp + out.expGained, version: p.version + 1 })
      .where(eq(players.id, p.id));
    const result: CraftResult = {
      recipeId: recipe.id,
      chance: craftChance(recipe, out.levelBefore, furnace),
      ...out,
      pills: [...out.pills],
    };
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "alchemy.crafted",
      payload: { req, seed, furnace: used, result },
    });
    return result;
  });
}

/** POST /herbs/fuse: thảo dược cùng loại cùng phẩm thành ít cây hơn ở phẩm kế tiếp, không thất bại. */
export async function fuseHerbs(db: Db, req: FuseHerbRequest): Promise<FuseHerbResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const herb = GAME_DATA.herbs.find((h) => h.id === req.code);
    if (!herb) throw new AppError("BAD_REQUEST", 400, `Không có thảo dược "${req.code}"`);
    const quality = fusedQuality(req.quality);
    if (!quality) throw new AppError("BAD_REQUEST", 400, `${herb.name} đã ở phẩm cao nhất`);
    const used = ALCHEMY_RULES.fuseCount * req.times;
    if (!(await takeStack(tx, p.id, herb.id, req.quality, used)))
      throw new AppError("NOT_ENOUGH_HERBS", 409, `Cần ${used} ${herb.name} cùng phẩm để ghép`);
    await addStacks(tx, p.id, [{ code: herb.id, quality, qty: req.times }]);
    await tx
      .update(players)
      .set({ version: p.version + 1 })
      .where(eq(players.id, p.id));
    const result: FuseHerbResult = { code: herb.id, used, quality, qty: req.times };
    await tx
      .insert(eventLog)
      .values({ playerId: p.id, type: "herb.fused", payload: { from: req.quality, ...result } });
    return result;
  });
}

/** POST /pills/use: tu vi đan cộng tu vi (đan độc làm giảm), buff đan cho trận sau, tẩy tủy, xóa Tâm ma. */
export async function usePill(db: Db, req: UsePillRequest, seed: string): Promise<UsePillResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const pill = pillOf(req.code);
    const effect = pill?.recipe.effect;
    if (!pill || !effect || effect.kind === "breakthrough" || effect.kind === "tribulation")
      throw new AppError("PILL_NOT_USABLE", 400, "Đan này không dùng trực tiếp được");
    const qty = effect.kind === "cultivation" ? req.qty : 1;
    if (effect.kind === "reroot" && tier(req.quality) < effect.minTier)
      throw new AppError(
        "QUALITY_TOO_LOW",
        400,
        `Cần ${QUALITIES[effect.minTier - 1]?.name ?? ""} trở lên`,
      );
    if (!(await takeStack(tx, p.id, req.code, req.quality, qty)))
      throw new AppError("NO_PILL", 409, "Không đủ đan này");

    const c = await unlockedCharacter(tx, p.id, req.characterId);
    const base = {
      used: qty,
      cultivationExp: 0,
      realmAfter: c.realmLevel,
      atBottleneck: false,
      wastedExp: 0,
      toxicity: p.pillToxicity,
      buff: null,
      spiritRoot: null,
    };
    let result: UsePillResult;
    if (effect.kind === "cultivation") {
      // Từng viên một: đan độc tăng dần nên viên sau yếu hơn.
      let realm = c.realmLevel;
      let exp = Number(c.cultivationExp);
      let tox = p.pillToxicity;
      let total = 0;
      let wasted = 0;
      let atBottleneck = false;
      for (let i = 0; i < qty; i++) {
        const gained = pillCultivation(
          effect.pct,
          req.quality,
          REALMS[realm]?.expToNext ?? 0,
          tox,
          pill.power,
        );
        const g = gainCultivation(realm, exp, gained, REALMS);
        realm = g.realmLevel;
        exp = g.cultivationExp;
        total += gained;
        wasted += g.wasted;
        atBottleneck = g.atBottleneck;
        tox += pillToxicity(req.quality);
      }
      await updateCharacter(tx, p.id, req.characterId, {
        realmLevel: realm,
        cultivationExp: String(exp),
      });
      await tx
        .update(players)
        .set({ pillToxicity: tox, version: p.version + 1 })
        .where(eq(players.id, p.id));
      result = {
        ...base,
        kind: "cultivation",
        cultivationExp: total,
        realmAfter: realm,
        atBottleneck,
        wastedExp: wasted,
        toxicity: tox,
      };
    } else if (effect.kind === "buff") {
      // Cùng loại buff thì thay bằng viên mới, không cộng dồn. Viên đan văn cũng là loại đó.
      const code = pill.recipe.id;
      const value = pillBuffValue(effect.value, req.quality, pill.power);
      await tx.delete(buffs).where(and(eq(buffs.playerId, p.id), eq(buffs.code, code)));
      await tx
        .insert(buffs)
        .values({ playerId: p.id, code, value: String(value), runsLeft: effect.runs });
      await tx
        .update(players)
        .set({ version: p.version + 1 })
        .where(eq(players.id, p.id));
      result = { ...base, kind: "buff", buff: { code, value, runsLeft: effect.runs } };
    } else if (effect.kind === "cleanse") {
      const gone = await tx
        .delete(buffs)
        .where(
          and(
            eq(buffs.playerId, p.id),
            eq(buffs.characterId, req.characterId),
            eq(buffs.code, BREAKTHROUGH_RULES.heartDemon.code),
            or(isNull(buffs.expiresAt), gt(buffs.expiresAt, new Date())),
          ),
        )
        .returning();
      // Báo lỗi thì cả giao dịch hủy, đan không mất.
      if (gone.length === 0)
        throw new AppError("PILL_NOT_USABLE", 409, "Tu sĩ này không bị Tâm ma");
      await tx
        .update(players)
        .set({ version: p.version + 1 })
        .where(eq(players.id, p.id));
      result = { ...base, kind: "cleanse" };
    } else {
      const root = spiritRootOf(c, p);
      const { elements } = newSpiritRoot(seed, req.characterId);
      await updateCharacter(tx, p.id, req.characterId, { spiritRoot: { ...root, elements } });
      await tx
        .update(players)
        .set({ version: p.version + 1 })
        .where(eq(players.id, p.id));
      result = { ...base, kind: "reroot", spiritRoot: elements };
    }
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "pill.used",
      payload: { req, seed, result },
    });
    return result;
  });
}
