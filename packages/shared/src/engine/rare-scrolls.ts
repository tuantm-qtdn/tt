import type { QualityId } from "../data/qualities.ts";
import type { RareScroll, Technique, Zone } from "../data/schema.ts";
import { TECHNIQUES } from "../data/techniques.ts";
import { rollQuality } from "./itemgen.ts";
import type { Rng } from "./rng.ts";
import { scrollQuality } from "./technique-drops.ts";

/**
 * Bí tịch vô cùng hiếm: mỗi lần hạ boss từ giới `tier` thử một lần. `chance` đặt sao cho tính cả mức chắc
 * chắn rơi (`pity`) thì trung bình đúng 40 và 150 lần hạ boss mới ra một quyển.
 */
export const RARE_SCROLLS: Readonly<
  Record<RareScroll, { tier: number; chance: number; pity: number; average: number }>
> = {
  "quang-am": { tier: 15, chance: 0.0147, pity: 60, average: 40 },
  "hon-don": { tier: 18, chance: 0.0045, pity: 250, average: 150 },
};
export const RARE_GROUPS = Object.keys(RARE_SCROLLS) as RareScroll[];
export const RARE_NAMES: Readonly<Record<RareScroll, string>> = {
  "quang-am": "Quang và Ám",
  "hon-don": "Hỗn Độn",
};
/** Giới thấp nhất có rơi bí tịch hiếm. */
export const RARE_FROM_TIER = Math.min(...RARE_GROUPS.map((g) => RARE_SCROLLS[g].tier));
/** Từ độ khó Thiên phạt tỉ lệ gấp ngần này. */
export const RARE_HARD_MULT = 2;

/** Số lần hạ boss liên tiếp chưa ra quyển nào của từng nhóm. */
export type RareMisses = Readonly<Record<RareScroll, number>>;
export const NO_MISSES: RareMisses = { "quang-am": 0, "hon-don": 0 };

export const rareBooks = (group: RareScroll): readonly Technique[] =>
  TECHNIQUES.filter((t) => t.rare === group);

/** Tỉ lệ nhân thêm của độ khó. */
export const rareMult = (mode: string): number =>
  mode === "thien-phat" || mode === "hon-don" ? RARE_HARD_MULT : 1;

/**
 * Một lần hạ boss. Ưu tiên quyển chưa có (`owned` gồm cả bí tịch chưa học); đủ hết rồi thì ra bản trùng
 * để nâng phẩm.
 */
export function rollRareScrolls(
  rng: Rng,
  zone: Zone,
  ctx: { misses: RareMisses; owned: readonly string[]; mult?: number; luck?: number },
): { scrolls: { techniqueId: string; quality: QualityId }[]; misses: RareMisses } {
  const misses = { ...ctx.misses };
  const scrolls: { techniqueId: string; quality: QualityId }[] = [];
  for (const group of RARE_GROUPS) {
    const rule = RARE_SCROLLS[group];
    if (zone.tier < rule.tier) continue;
    // Mỗi nhóm một nhánh, nên nhóm này trúng hay trượt không làm đổi nhóm kia.
    const r = rng.fork(group);
    if (!r.chance(rule.chance * (ctx.mult ?? 1)) && misses[group] + 1 < rule.pity) {
      misses[group]++;
      continue;
    }
    misses[group] = 0;
    const all = rareBooks(group);
    const fresh = all.filter((t) => !ctx.owned.includes(t.id));
    const book = r.pick(fresh.length > 0 ? fresh : all);
    const quality = scrollQuality(zone, rollQuality(r, ctx.luck ?? 0, zone.tier));
    scrolls.push({ techniqueId: book.id, quality });
  }
  return { scrolls, misses };
}
