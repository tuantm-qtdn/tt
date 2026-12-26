import { AFFIXES, GOD_TALENTS, GEAR_TEMPLATES } from "../data/equipment.ts";
import { ELEMENTS } from "../data/elements.ts";
import { ZONES } from "../data/zones.ts";
import { GEAR_SETS } from "../data/gear-sets.ts";
import { RUN_REWARDS } from "../data/run-rewards.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type {
  Affix,
  ElementId,
  GearSlot,
  GearStat,
  GearTemplate,
  GodTalent,
} from "../data/schema.ts";
import type { Rng } from "./rng.ts";

export interface GearTables {
  readonly templates: readonly GearTemplate[];
  readonly affixes: readonly Affix[];
  readonly talents: readonly GodTalent[];
}

export const GEAR_TABLES: GearTables = {
  templates: GEAR_TEMPLATES,
  affixes: AFFIXES,
  talents: GOD_TALENTS,
};

/** Hệ số tăng theo cấp đồ cho chỉ số phẳng: công, sinh lực, thủ (mục 1.5). */
export const ITEM_LEVEL_GROWTH = 1.12;
/**
 * Chỉ số phần trăm và chỉ số trận (bạo kích, tốc, hồi chiêu...) tăng đều theo cấp đồ. Nếu nhân lũy
 * thừa như chỉ số phẳng thì từ giới 4 mọi chỉ số đều chạm trần và không yêu thú nào chạm được người chơi.
 */
export const ITEM_LEVEL_PCT_GROWTH = 0.1;
const FLAT_STATS: ReadonlySet<GearStat> = new Set(["atk", "hp", "def"]);
export const statGrowth = (stat: GearStat, itemLevel: number): number =>
  FLAT_STATS.has(stat) ? ITEM_LEVEL_GROWTH ** itemLevel : 1 + ITEM_LEVEL_PCT_GROWTH * itemLevel;
/** Mỗi cấp giới trên 1 chuyển thêm 3 điểm trọng số khỏi Phàm phẩm, như 3 điểm Cơ duyên. */
export const DIFFICULTY_SHIFT_PER_TIER = 3;

/** Khi có phẩm thấp nhất (minQuality), mỗi điểm Cơ duyên chỉ chuyển chừng này điểm phần trăm. */
export const MIN_QUALITY_SHIFT = 0.25;

/**
 * Trọng số từng phẩm (mục 1.1): bắt đầu từ tỉ lệ rơi gốc; mỗi điểm Cơ duyên (và độ khó) chuyển
 * 1 điểm phần trăm từ Phàm lên các bậc cao, chia theo tỉ lệ gốc của chúng. Có `min` thì phẩm dưới đó
 * không ra, các phẩm còn lại chia nhau đủ 100, và Cơ duyên chuyển từ phẩm `min` lên với MIN_QUALITY_SHIFT.
 */
export function qualityWeights(
  luck: number,
  difficulty: number,
  min: QualityId = "pham",
): number[] {
  const from = QUALITIES.findIndex((q) => q.id === min);
  const kept = QUALITIES.slice(from).reduce((a, q) => a + q.baseDropRate, 0);
  const base = QUALITIES.map((q, i) => (i < from ? 0 : (q.baseDropRate * 100) / kept));
  const lowest = base[from] ?? 0;
  const points = Math.max(0, luck) + Math.max(0, difficulty - 1) * DIFFICULTY_SHIFT_PER_TIER;
  const shift = Math.min(lowest, points * (from > 0 ? MIN_QUALITY_SHIFT : 1));
  const higher = 100 - lowest;
  return base.map((w, i) => (i === from ? w - shift : w + (shift * w) / higher));
}

/** rollQuality(seed, luck, difficulty) ở mục 3.1: seed nằm trong rng. */
export function rollQuality(
  rng: Rng,
  luck: number,
  difficulty: number,
  min: QualityId = "pham",
): QualityId {
  const weights = qualityWeights(luck, difficulty, min);
  const idx = rng.weighted(
    QUALITIES.map((_, i) => i),
    (i) => weights[i] ?? 0,
  );
  return QUALITIES[idx]?.id ?? "pham";
}

export interface GeneratedItem {
  readonly templateId: string;
  readonly slot: GearSlot;
  readonly quality: QualityId;
  readonly itemLevel: number;
  readonly main: readonly { stat: GearStat; value: number }[];
  readonly affixes: readonly { id: string; stat: GearStat; value: number }[];
  readonly talent: string | null;
  /** Hệ ngũ hành; null là không có hệ. */
  readonly element: ElementId | null;
}

const round = (v: number) => Math.round(v * 10) / 10;

export interface GenerateOptions {
  readonly slot?: GearSlot;
  readonly templateId?: string;
  readonly itemLevel: number;
  readonly quality: QualityId;
  readonly element?: ElementId | null;
}

/**
 * Sinh một món (mục 1.5). Chỉ số chính = gốc × hệ số phẩm × statGrowth(cấp). Affix rút theo trọng số,
 * không trùng chỉ số trên một món, giá trị = khoảng gốc × statGrowth(cấp) × roll 0.6..1.0.
 */
export function generateItem(
  rng: Rng,
  opts: GenerateOptions,
  tables: GearTables = GEAR_TABLES,
): GeneratedItem {
  const quality = QUALITIES.find((q) => q.id === opts.quality);
  if (!quality) throw new RangeError(`không có phẩm "${opts.quality}"`);
  let template: GearTemplate | undefined;
  if (opts.templateId) template = tables.templates.find((t) => t.id === opts.templateId);
  else {
    // Món thuộc bộ chỉ rơi ở giới của bộ (rollDrop), không lẫn vào đồ thường.
    const pool = tables.templates.filter((t) => !t.set && (!opts.slot || t.slot === opts.slot));
    template = pool.length > 0 ? rng.pick(pool) : undefined;
  }
  if (!template) throw new RangeError("không có mẫu trang bị phù hợp");
  const level = Math.max(0, Math.floor(opts.itemLevel));

  const main = template.main.map((m) => ({
    stat: m.stat,
    value: round(m.value * quality.statMultiplier * statGrowth(m.stat, level)),
  }));

  const slot = template.slot;
  const mainStats = new Set(main.map((m) => m.stat));
  let pool = tables.affixes.filter(
    (x) => (!x.slots || x.slots.includes(slot)) && !mainStats.has(x.stat),
  );
  const affixes: { id: string; stat: GearStat; value: number }[] = [];
  for (let k = 0; k < quality.affixCount && pool.length > 0; k++) {
    const x = rng.weighted(pool, (p) => p.weight);
    pool = pool.filter((p) => p.stat !== x.stat);
    const roll = rng.float(0.6, 1.0);
    const value = x.flat
      ? Math.max(1, Math.round(x.max * roll))
      : round(Math.max(x.min, x.max * roll) * statGrowth(x.stat, level));
    affixes.push({ id: x.id, stat: x.stat, value });
  }

  let talent: string | null = null;
  if (quality.id === "than") {
    const ok = tables.talents.filter((t) => !t.slots || t.slots.includes(slot));
    if (ok.length > 0) talent = rng.pick(ok).id;
  }

  return {
    templateId: template.id,
    slot,
    quality: quality.id,
    itemLevel: level,
    main,
    affixes,
    talent,
    element: opts.element ?? null,
  };
}

function rollElement(rng: Rng, quality: QualityId, zoneId: string): ElementId | null {
  const { elementChance, zoneElementShare } = RUN_REWARDS.gear;
  if (!rng.chance(elementChance[quality])) return null;
  const home = ZONES.find((z) => z.id === zoneId)?.element;
  if (home && rng.chance(zoneElementShare)) return home;
  return rng.pick(ELEMENTS.filter((e) => e.id !== home)).id;
}

const plainByZone = new Map<string, readonly GearTemplate[]>();

/**
 * Đồ thường rơi ở một giới: đúng một mẫu cho mỗi ô, cố định. Ô có n mẫu thì n giới liền nhau trên thang thường rơi đủ.
 * Cùng với bộ của giới (gear-sets.ts) thành danh sách rơi; độ khó không đổi danh sách này.
 */
export function plainGearOfZone(zoneId: string): readonly GearTemplate[] {
  const known = plainByZone.get(zoneId);
  if (known) return known;
  const at = (ZONES.find((z) => z.id === zoneId)?.tier ?? 1) - 1;
  const slots = [...new Set(GEAR_TEMPLATES.map((t) => t.slot))];
  const list = slots.flatMap((slot, i) => {
    const pool = GEAR_TEMPLATES.filter((t) => !t.set && t.slot === slot);
    // Mỗi ba giới lại đổi cách ghép, để các giới không lặp y hệt danh sách.
    return pool[(at + Math.floor(at / pool.length) * i) % pool.length] ?? [];
  });
  plainByZone.set(zoneId, list);
  return list;
}

/**
 * Một món rơi ở giới `zoneId`: có `RUN_REWARDS.gear.setChance` là món của bộ rơi ở giới đó, còn lại
 * là đồ thường của giới (plainGearOfZone). Món nào cũng có một tỉ lệ nhỏ mang hệ, thường là hệ của giới. Dùng chung cho đồ
 * sau trận và Rương trang bị. `fromSet` thì chắc chắn là món của bộ.
 */
export function rollDrop(
  rng: Rng,
  opts: Pick<GenerateOptions, "quality" | "itemLevel"> & {
    readonly zoneId: string;
    readonly fromSet?: boolean;
  },
): GeneratedItem {
  const { zoneId } = opts;
  const rest = {
    quality: opts.quality,
    itemLevel: opts.itemLevel,
    element: rollElement(rng, opts.quality, zoneId),
  };
  const set = GEAR_SETS.find((s) => s.zones.includes(zoneId));
  const piece =
    set && (opts.fromSet || rng.chance(RUN_REWARDS.gear.setChance))
      ? rng.pick(GEAR_TEMPLATES.filter((t) => t.set === set.id))
      : rng.pick(plainGearOfZone(zoneId));
  return generateItem(rng, { ...rest, templateId: piece.id });
}
