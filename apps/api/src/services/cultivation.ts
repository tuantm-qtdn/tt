import {
  type BreakthroughRequest,
  type BreakthroughResult,
  GAME_DATA,
  QUALITIES,
  type QualityId,
  REALMS,
  Rng,
  breakthrough,
  breakthroughTarget,
  pendingDaoSeeds,
  stackName,
  supportValue,
} from "@tt/shared";
import { and, eq, gt } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { buffs, eventLog, players, stacks } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { takeStack } from "./alchemy.ts";
import { lockPlayer } from "./runs.ts";

/** POST /cultivation/breakthrough (mục 1.3, luồng 2.3). Mọi đan đã uống mất dù thành hay bại. */
export async function doBreakthrough(
  db: Db,
  { pillQuality, supports }: BreakthroughRequest,
  seed: string,
): Promise<BreakthroughResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const exp = Number(p.cultivationExp);
    const target = breakthroughTarget(p.realmLevel, exp, REALMS);
    if (!target?.breakthrough)
      throw new AppError("NOT_ENOUGH_EXP", 409, "Chưa đủ tu vi hoặc chưa tới bình cảnh");
    const pill = target.breakthrough.pill;

    const owned = await tx
      .select()
      .from(stacks)
      .where(and(eq(stacks.playerId, p.id), eq(stacks.code, pill), gt(stacks.qty, 0)));
    const tier = (q: string) => QUALITIES.find((x) => x.id === q)?.tier ?? 0;
    const chosen = pillQuality
      ? owned.find((s) => s.quality === pillQuality)
      : owned.sort((a, b) => tier(b.quality) - tier(a.quality))[0];
    if (!chosen)
      throw new AppError("NO_BREAKTHROUGH_PILL", 409, `Cần ${target.majorName} Đan để độ kiếp`);
    const quality = chosen.quality as QualityId;

    for (const s of supports)
      if (!supportValue(s))
        throw new AppError("BAD_REQUEST", 400, `${stackName(s.code)} không hỗ trợ độ kiếp`);

    const out = breakthrough(
      Rng.fromSeed(seed),
      { realmLevel: p.realmLevel, cultivationExp: exp, pillQuality: quality, supports },
      REALMS,
    );

    for (const s of [{ code: pill, quality }, ...supports])
      if (!(await takeStack(tx, p.id, s.code, s.quality, 1)))
        throw new AppError("NO_PILL", 409, `Không còn ${stackName(s.code)} phẩm này`);
    await tx
      .update(players)
      .set({
        realmLevel: out.realmLevel,
        cultivationExp: String(out.cultivationExp),
        version: p.version + 1,
      })
      .where(eq(players.id, p.id));
    for (const b of out.buffs) {
      await tx
        .insert(buffs)
        .values({ playerId: p.id, code: b.code, value: String(b.value), runsLeft: b.runs });
    }

    const result: BreakthroughResult = {
      success: out.success,
      chance: out.chance,
      realmBefore: p.realmLevel,
      realmAfter: out.realmLevel,
      lostExp: out.lostExp,
      pill: { code: pill, quality },
      supports,
      heartDemon: out.buffs.length > 0,
    };
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: out.success ? "cultivation.breakthrough" : "cultivation.breakthrough_failed",
      payload: { ...result, seed },
    });
    return result;
  });
}

/** POST /cultivation/dao-seed: chọn một Đạo chủng của đại cảnh giới đã tới mà chưa chọn. */
export async function chooseDaoSeed(db: Db, seedId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const gate = pendingDaoSeeds(p.daoSeeds, p.realmLevel, GAME_DATA).find((g) =>
      g.seeds.some((s) => s.id === seedId),
    );
    if (!gate)
      throw new AppError("DAO_SEED_NOT_OFFERED", 409, "Không chọn được Đạo chủng này lúc này");
    await tx
      .update(players)
      .set({ daoSeeds: [...p.daoSeeds, seedId], version: p.version + 1 })
      .where(eq(players.id, p.id));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "cultivation.dao_seed",
      payload: { seedId, major: gate.realm.major },
    });
  });
}
