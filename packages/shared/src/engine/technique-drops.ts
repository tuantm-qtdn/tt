import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type { Technique, Zone } from "../data/schema.ts";
import { TECHNIQUES_BY_ZONE } from "../data/technique-zones.ts";
import { SCROLL_LOCAL_WEIGHT, TECHNIQUE_GRADES, TECHNIQUES } from "../data/techniques.ts";
import { ZONES } from "../data/zones.ts";
import type { Rng } from "./rng.ts";

/** Giới mở khóa công pháp này. */
export const techniqueZone = (techniqueId: string): Zone | undefined =>
  ZONES.find((z) => TECHNIQUES_BY_ZONE[z.id]?.includes(techniqueId));

/** Bí tịch thường (không tính nhóm hiếm) có thể rơi ở giới này: mọi quyển mở ở giới này hoặc giới cấp thấp hơn. */
export function techniquesIn(zone: Zone): { technique: Technique; weight: number }[] {
  return TECHNIQUES.flatMap((technique) => {
    if (technique.rare) return [];
    const from = techniqueZone(technique.id);
    if (!from || (from.id !== zone.id && from.tier >= zone.tier)) return [];
    const grade = TECHNIQUE_GRADES.find((g) => g.id === technique.grade);
    const local = from.id === zone.id ? SCROLL_LOCAL_WEIGHT : 1;
    return [{ technique, weight: (grade?.weight ?? 0) * local }];
  });
}

/**
 * Phẩm bí tịch ở giới này không vượt quá bậc giới + 1 (giới đầu tới Linh phẩm). Học bí tịch không
 * đòi cảnh giới, nên chặn ở chỗ rơi để vài trận đầu không nhặt được Thần phẩm.
 */
export function scrollQuality(zone: Zone, rolled: QualityId): QualityId {
  const max = QUALITIES[Math.min(QUALITIES.length, zone.tier + 1) - 1];
  const got = QUALITIES.find((q) => q.id === rolled);
  return max && got && got.tier > max.tier ? max.id : rolled;
}

/** Rút một bí tịch rơi ở giới này. Quyển mở ở chính giới này dễ rơi hơn, quyển mạnh hiếm hơn. */
export function pickTechnique(rng: Rng, zone: Zone): Technique {
  const pool = techniquesIn(zone);
  let roll = rng.next() * pool.reduce((s, x) => s + x.weight, 0);
  for (const x of pool) {
    roll -= x.weight;
    if (roll < 0) return x.technique;
  }
  const last = pool.at(-1);
  if (!last) throw new RangeError(`giới "${zone.id}" không có công pháp nào`);
  return last.technique;
}
