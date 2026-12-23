import {
  type BreakthroughResult,
  QUALITIES,
  type QualityId,
  REALMS,
  Rng,
  breakthrough,
  breakthroughTarget,
} from "@tt/shared";
import { and, eq, gt, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { buffs, eventLog, players, stacks } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer } from "./runs.ts";

/** POST /cultivation/breakthrough (mục 1.3, luồng 2.3). Đan mất dù thành hay bại. */
export async function doBreakthrough(
  db: Db,
  pillQuality: QualityId | undefined,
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
      throw new AppError("NO_BREAKTHROUGH_PILL", 409, `Cần ${target.majorName} Đan để đột phá`);
    const quality = chosen.quality as QualityId;

    const out = breakthrough(
      Rng.fromSeed(seed),
      { realmLevel: p.realmLevel, cultivationExp: exp, pillQuality: quality },
      REALMS,
    );

    await tx
      .update(stacks)
      .set({ qty: sql`${stacks.qty} - 1` })
      .where(and(eq(stacks.playerId, p.id), eq(stacks.code, pill), eq(stacks.quality, quality)));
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
    };
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: out.success ? "cultivation.breakthrough" : "cultivation.breakthrough_failed",
      payload: { ...result, seed },
    });
    return result;
  });
}
