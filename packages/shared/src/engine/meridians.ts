import type { GameData } from "../data/index.ts";
import type { GearStat, MeridianNode } from "../data/schema.ts";

/** Cấp thông thạo từ số giây đã chơi bằng tu sĩ đó. */
export function masteryLevel(exp: number, data: Pick<GameData, "masteryRules">): number {
  const r = data.masteryRules;
  let lv = 0;
  while (lv < r.maxLevel && r.base * (lv + 1) ** r.exponent <= exp) lv++;
  return lv;
}

/** Tổng giây cần để đạt cấp `level`. */
export const masteryExpFor = (level: number, data: Pick<GameData, "masteryRules">): number =>
  Math.round(data.masteryRules.base * level ** data.masteryRules.exponent);

export function meridianTree(
  characterId: string,
  data: Pick<GameData, "meridianTrees">,
): readonly MeridianNode[] {
  return data.meridianTrees.find((t) => t.characterId === characterId)?.nodes ?? [];
}

/** Điểm còn lại = cấp thông thạo − điểm đã tiêu. */
export function meridianPoints(
  characterId: string,
  masteryExp: number,
  opened: readonly string[],
  data: Pick<GameData, "meridianTrees" | "masteryRules">,
): number {
  const nodes = meridianTree(characterId, data);
  const spent = opened.reduce((s, id) => s + (nodes.find((n) => n.id === id)?.cost ?? 0), 0);
  return masteryLevel(masteryExp, data) - spent;
}

export function meridianBlocker(
  node: MeridianNode,
  opened: readonly string[],
  points: number,
): "OPEN" | "LOCKED" | "POINTS" | null {
  if (opened.includes(node.id)) return "OPEN";
  if (node.requires.some((r) => !opened.includes(r))) return "LOCKED";
  if (points < node.cost) return "POINTS";
  return null;
}

/** Tổng chỉ số từ các huyệt đã mở. */
export function meridianStats(
  characterId: string,
  opened: readonly string[],
  data: Pick<GameData, "meridianTrees">,
): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  for (const n of meridianTree(characterId, data))
    if (opened.includes(n.id))
      for (const s of n.stats) out[s.stat] = Math.round(((out[s.stat] ?? 0) + s.value) * 100) / 100;
  return out;
}
