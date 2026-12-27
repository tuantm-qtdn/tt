import { playSecOf, type RunResult } from "../../contracts/run.ts";
import { RUN_REWARDS } from "../../data/run-rewards.ts";
import type { Zone } from "../../data/schema.ts";
import { SPIRIT_ROOTS } from "../../data/spirit-roots.ts";
import { type GeneratedItem, rollDrop, rollQuality } from "../itemgen.ts";
import type { Rng } from "../rng.ts";
import type { QualityId } from "../../data/qualities.ts";
import { pickTechnique, scrollQuality } from "../technique-drops.ts";
import { HERBS } from "../../data/alchemy.ts";
import { PET_RULES } from "../../data/pets.ts";

export interface RewardContext {
  readonly zone: Zone;
  /** Số hệ của linh căn người chơi (1..5). */
  readonly spiritRootElements: number;
  /** Tổng bonus tu vi từ tâm pháp, đan; 0.2 nghĩa là +20%. */
  readonly cultivationBonus: number;
  /** Cơ duyên, đẩy phẩm chất đồ rơi lên (mục 1.1). */
  readonly luck?: number;
  /** Cộng vào cấp đồ rơi cao nhất (độ khó cao). */
  readonly itemLevelBonus?: number;
  /** Trang bị rơi ra thấp nhất là phẩm này (độ khó cao). */
  readonly minQuality?: QualityId;
  /** Linh mạch: thêm % linh thạch, % Ngộ đạo và số thảo dược. */
  readonly stonesPct?: number;
  readonly insightPct?: number;
  readonly extraHerbs?: number;
}

export interface RunRewards {
  readonly cultivationExp: number;
  readonly spiritStones: number;
  readonly insight: number;
  readonly items: readonly GeneratedItem[];
  /** Bí tịch công pháp rơi được. */
  readonly scrolls: readonly { techniqueId: string; quality: QualityId }[];
  /** Thảo dược hái được. */
  readonly herbs: readonly { herb: string; quality: QualityId }[];
  /** Phẩm của từng trứng linh thú rơi được. */
  readonly eggs: readonly QualityId[];
}

/**
 * Khoảng cấp của đồ rơi sau trận, tính cả hai đầu. Lên một giới hay một độ khó thì khoảng dịch lên
 * itemLevelPerTier cấp: 1-5, 1-10, 6-15, 11-20...
 */
export function dropLevelRange(zoneTier: number, itemLevelBonus = 0): { min: number; max: number } {
  const { itemLevelPerTier, itemLevelSpread } = RUN_REWARDS.gear;
  const max = zoneTier * itemLevelPerTier + itemLevelBonus;
  return { min: Math.max(1, max - itemLevelSpread + 1), max };
}

/**
 * Phần thưởng lâu dài của một trận (mục 1.3, 1.8). Server gọi với seed của trận, nên gửi lại
 * cùng kết quả luôn ra cùng phần thưởng. Kết quả phải qua validateRunResult trước.
 */
export function computeRunRewards(
  rng: Rng,
  result: RunResult,
  ctx: RewardContext,
  rules = RUN_REWARDS,
): RunRewards {
  const root = SPIRIT_ROOTS.find((r) => r.elements === ctx.spiritRootElements);
  if (!root) throw new RangeError(`linh căn ${ctx.spiritRootElements} hệ không có trong dữ liệu`);

  // Phút thật: tăng tốc thì phần thưởng theo thời gian giảm theo, phần theo yêu thú giữ nguyên.
  const minutes = Math.min(playSecOf(result), ctx.zone.durationSec) / 60;
  const victory = result.status === "victory";
  const c = rules.cultivation;
  const cultivationBase =
    c.perMinute * minutes +
    c.perElite * result.elitesKilled +
    c.perBoss * (result.bossKilled ? 1 : 0);
  const cultivationExp = Math.floor(
    cultivationBase *
      (c.byTier[ctx.zone.tier - 1] ?? 1) *
      root.cultivationMultiplier *
      (1 + ctx.cultivationBonus),
  );

  const s = rules.spiritStones;
  const fromKills =
    result.kills * s.perKill * ctx.zone.tier * rng.float(1 - s.spread, 1 + s.spread);
  const spiritStones = Math.floor(
    (Math.floor(fromKills) + (victory ? rules.completion.spiritStones * ctx.zone.tier : 0)) *
      (1 + (ctx.stonesPct ?? 0) / 100),
  );

  const insight = Math.floor(
    (Math.floor(rules.insight.perMinute * minutes) + (victory ? rules.completion.insight : 0)) *
      (1 + (ctx.insightPct ?? 0) / 100),
  );

  // Đồ rút sau linh thạch, nên thêm đồ không làm đổi số linh thạch của cùng seed.
  const g = rules.gear;
  let drops = result.bossKilled ? g.bossDrops : 0;
  for (let i = 0; i < result.elitesKilled; i++) if (rng.chance(g.eliteChance)) drops++;
  for (let i = 0; i < result.chestsOpened; i++) if (rng.chance(g.chestChance)) drops++;
  drops = Math.max(drops, Math.floor((minutes * 60) / g.pitySec));
  const levels = dropLevelRange(ctx.zone.tier, ctx.itemLevelBonus);
  // Cấp đồ rút ở nhánh riêng, nên không làm đổi món, phẩm và các phần thưởng khác của cùng seed.
  const levelRng = rng.fork("cap-do");
  const items: GeneratedItem[] = [];
  for (let i = 0; i < drops; i++) {
    // Phẩm trang bị chỉ theo Cơ duyên và độ khó (lootLuck, minQuality), không theo giới: giới quyết định rơi món gì.
    const quality = rollQuality(rng, ctx.luck ?? 0, 1, ctx.minQuality);
    const fromSet = result.bossKilled && i < g.bossSetDrops;
    const itemLevel = levelRng.int(levels.min, levels.max);
    items.push(rollDrop(rng, { quality, itemLevel, zoneId: ctx.zone.id, fromSet }));
  }

  // Bí tịch rút sau đồ, cùng lý do.
  const sc = rules.scrolls;
  let scrollDrops = result.bossKilled ? sc.bossDrops : 0;
  for (let i = 0; i < result.elitesKilled; i++) if (rng.chance(sc.eliteChance)) scrollDrops++;
  const scrolls: { techniqueId: string; quality: QualityId }[] = [];
  for (let i = 0; i < scrollDrops; i++) {
    const quality = rollQuality(rng, ctx.luck ?? 0, ctx.zone.tier);
    scrolls.push({
      techniqueId: pickTechnique(rng, ctx.zone).id,
      quality: scrollQuality(ctx.zone, quality),
    });
  }

  // Thảo dược rút sau bí tịch.
  const hr = rules.herbs;
  const pool = HERBS.filter((h) => h.source === "any" && h.zoneTier <= ctx.zone.tier);
  const herbCount =
    Math.floor(minutes / hr.minutesPer) +
    result.elitesKilled * hr.perElite +
    (victory ? hr.victoryBonus : 0) +
    (minutes >= hr.minutesPer ? (ctx.extraHerbs ?? 0) : 0);
  const herbs: { herb: string; quality: QualityId }[] = [];
  for (let i = 0; i < herbCount && pool.length > 0; i++) {
    const quality = rollQuality(rng, ctx.luck ?? 0, ctx.zone.tier);
    herbs.push({ herb: rng.pick(pool).id, quality });
  }

  // Trứng linh thú dùng nhánh riêng, nên không làm lệch các phần thưởng khác của cùng seed.
  const eggRng = rng.fork("trung-linh-thu");
  const eggs: QualityId[] = [];
  const rollEgg = (chance: number) => {
    if (eggRng.chance(chance)) eggs.push(rollQuality(eggRng, ctx.luck ?? 0, ctx.zone.tier));
  };
  for (let i = 0; i < result.elitesKilled; i++) rollEgg(PET_RULES.eggs.eliteChance);
  if (result.bossKilled) rollEgg(PET_RULES.eggs.bossChance);

  // Nguyên liệu độ kiếp rút ở nhánh riêng, để không làm đổi các món khác của cùng seed.
  const bossRng = rng.fork("boss-herbs");
  const bh = rules.bossHerbs;
  const rare = HERBS.filter((h) => h.source === "boss" && h.zoneTier <= ctx.zone.tier);
  let rareCount = result.bossKilled ? bh.bossDrops : 0;
  for (let i = 0; i < result.elitesKilled; i++) if (bossRng.chance(bh.eliteChance)) rareCount++;
  for (let i = 0; i < rareCount && rare.length > 0; i++) {
    const quality = rollQuality(bossRng, ctx.luck ?? 0, ctx.zone.tier);
    herbs.push({ herb: bossRng.pick(rare).id, quality });
  }

  return { cultivationExp, spiritStones, insight, items, scrolls, herbs, eggs };
}
