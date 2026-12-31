import {
  ACHIEVEMENTS,
  type AchievementReward,
  type AchievementStats,
  type AchievementView,
  addReward,
  type ClaimAchievementsRequest,
  type ClaimAchievementsResult,
  QUALITIES,
  tierRewards,
  tiersReached,
} from "@tt/shared";
import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { achievementClaims, currencies, eventLog, players } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Đo mọi số liệu thành tựu từ dữ liệu sẵn có, nên tính cả những gì làm trước khi có thành tựu. */
async function achievementStats(db: Db | Tx, playerId: string): Promise<AchievementStats> {
  const tiers = sql.join(
    QUALITIES.map((q) => sql`when ${q.id} then ${q.tier}::int`),
    sql` `,
  );
  const [r] = await db.execute<Record<keyof AchievementStats, string>>(sql`
    with played as (
      select mode, seed, result, outcome from runs
      where player_id = ${playerId} and result is not null and mode <> 'tu-tao'
    ), fights as (
      select
        count(*) filter (where result->>'status' = 'victory') as "wins",
        coalesce(sum((result->>'kills')::int), 0) as "kills",
        coalesce(sum((result->>'elitesKilled')::int), 0) as "elites",
        count(*) filter (where (result->>'bossKilled')::boolean) as "bosses",
        coalesce(max((result->>'level')::int), 0) as "bestLevel",
        coalesce(floor(max((result->>'survivedSec')::float) filter (where mode = 'vo-tan') / 60), 0)
          as "endlessMinutes",
        count(distinct seed) filter (where mode = 'ngay') as "dailies"
      from played
    ), log as (
      select
        coalesce(sum(coalesce((payload->'req'->>'times')::int, 1))
          filter (where type = 'alchemy.crafted'), 0) as "crafts",
        coalesce(sum((payload->>'count')::int) filter (where type = 'item.salvaged'), 0)
          as "salvaged",
        coalesce(max((payload->>'to')::int) filter (where type = 'item.enhanced'), 0) as "enhance"
      from event_log
      where player_id = ${playerId}
        and type in ('alchemy.crafted', 'item.salvaged', 'item.enhanced')
    ), zones as (
      select
        count(*) filter (where mode = 'thuong' and cleared) as "zonesCleared",
        count(*) filter (where mode = 'tam-ma' and cleared) as "heartDemonsCleared",
        -- Tổng số tầng đã vượt; leo từ chân tháp nên cũng là tầng cao nhất.
        coalesce(sum(best_floor), 0) as "towerFloor"
      from zone_progress where player_id = ${playerId}
    ), chars as (
      select
        count(*) filter (where unlocked) as "characters",
        coalesce(sum(jsonb_array_length(meridians)), 0) as "meridians",
        coalesce(sum((select count(*) from jsonb_object_keys(dao_heart))), 0) as "daoTam"
      from characters where player_id = ${playerId}
    ), tech as (
      select count(*) as "techniques", coalesce(max(layer), 0) as "techniqueLayer"
      from techniques where player_id = ${playerId}
    )
    select fights.*, log.*, zones.*, chars.*, tech.*,
      (select coalesce(max(realm_level), 0) from characters
        where player_id = ${playerId} and unlocked) as "realm",
      (select coalesce(sum(level), 0) from meta_upgrades
        where player_id = ${playerId} and node_id not like 'thap-%')
        as "metaLevels",
      (select coalesce(max(case it->>'quality' ${tiers} else 0 end), 0)
        from played, jsonb_array_elements(played.outcome->'items') it) as "itemTier"
    from fights, log, zones, chars, tech`);
  if (!r) throw new Error("không đo được thành tựu");
  return Object.fromEntries(
    Object.entries(r).map(([k, v]) => [k, Number(v)]),
  ) as unknown as AchievementStats;
}

/** Tiến độ và số bậc đã nhận của mọi thành tựu, cho GET /state. */
export async function listAchievements(db: Db | Tx, playerId: string): Promise<AchievementView[]> {
  const [stats, rows] = await Promise.all([
    achievementStats(db, playerId),
    db.select().from(achievementClaims).where(eq(achievementClaims.playerId, playerId)),
  ]);
  const claimed = new Map(rows.map((r) => [r.achievementId, r.tier]));
  return ACHIEVEMENTS.map((a) => ({
    id: a.id,
    progress: stats[a.metric],
    claimed: claimed.get(a.id) ?? 0,
  }));
}

/**
 * POST /achievements/claim: nhận mọi bậc đã đạt của một thành tựu, hoặc của tất cả. Khóa người
 * chơi rồi mới đọc số bậc đã nhận, nên gửi hai lần chỉ cộng thưởng một lần.
 */
export async function claimAchievements(
  db: Db,
  req: ClaimAchievementsRequest,
): Promise<ClaimAchievementsResult> {
  if (req.id && !ACHIEVEMENTS.some((a) => a.id === req.id))
    throw new AppError("BAD_REQUEST", 400, `Không có thành tựu "${req.id}"`);
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const claimed: ClaimAchievementsResult["claimed"] = [];
    const reward: AchievementReward = {};
    for (const v of await listAchievements(tx, p.id)) {
      const a = ACHIEVEMENTS.find((x) => x.id === v.id);
      if (!a || (req.id && a.id !== req.id)) continue;
      const to = tiersReached(a, v.progress);
      if (to <= v.claimed) continue;
      addReward(reward, tierRewards(a, v.claimed, to));
      claimed.push({ id: a.id, from: v.claimed, to });
      await tx
        .insert(achievementClaims)
        .values({ playerId: p.id, achievementId: a.id, tier: to })
        .onConflictDoUpdate({
          target: [achievementClaims.playerId, achievementClaims.achievementId],
          set: { tier: to, claimedAt: sql`now()` },
        });
    }
    if (claimed.length === 0)
      throw new AppError("ACHIEVEMENT_NOT_READY", 409, "Chưa có thưởng thành tựu nào để nhận");
    for (const [code, amount] of Object.entries(reward))
      await tx
        .insert(currencies)
        .values({ playerId: p.id, code, amount: String(amount) })
        .onConflictDoUpdate({
          target: [currencies.playerId, currencies.code],
          set: { amount: sql`${currencies.amount} + excluded.amount` },
        });
    await tx
      .update(players)
      .set({ version: p.version + 1 })
      .where(eq(players.id, p.id));
    const result = { claimed, reward };
    await tx
      .insert(eventLog)
      .values({ playerId: p.id, type: "achievement.claimed", payload: result });
    return result;
  });
}
