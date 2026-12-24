import type { GameData } from "../data/index.ts";
import { GEAR_ELEMENT } from "../data/elements.ts";
import type { ElementId, GearSet, GearTemplate, SetBoostStat } from "../data/schema.ts";
import type { ResolvedProc } from "./techniques.ts";

/** Số món cần cho hai mốc hiệu ứng. */
export const SET_TWO = 2;
export const SET_FOUR = 4;

type SetData = Pick<GameData, "gearSets" | "gearTemplates">;

/** Bộ của một món, theo mã mẫu; null là đồ lẻ. */
export function setOf(templateId: string, data: SetData): GearSet | null {
  const id = data.gearTemplates.find((t) => t.id === templateId)?.set;
  return data.gearSets.find((s) => s.id === id) ?? null;
}

/** Bốn món của bộ, theo thứ tự trong dữ liệu. */
export const setPieces = (setId: string, data: SetData): GearTemplate[] =>
  data.gearTemplates.filter((t) => t.set === setId);

/** Bộ rơi ở giới này. */
export const setOfZone = (zoneId: string, data: Pick<GameData, "gearSets">): GearSet | null =>
  data.gearSets.find((s) => s.zones.includes(zoneId)) ?? null;

/** Số món mỗi bộ đang mặc, nhiều món xếp trước. Mỗi ô một món nên không có món trùng. */
export function wornSets(
  gear: readonly { readonly templateId: string }[],
  data: SetData,
): { readonly set: GearSet; readonly count: number }[] {
  const count = new Map<GearSet, number>();
  for (const g of gear) {
    const s = setOf(g.templateId, data);
    if (s) count.set(s, (count.get(s) ?? 0) + 1);
  }
  return [...count].map(([set, n]) => ({ set, count: n })).sort((a, b) => b.count - a.count);
}

/** Số món cùng hệ với tu sĩ được tính, và % công chúng cộng. */
export function gearElementBonus(
  gear: readonly { readonly element?: ElementId | null }[],
  own: ElementId | null | undefined,
): { readonly pieces: number; readonly atkPct: number } {
  const same = own ? gear.filter((g) => g.element === own).length : 0;
  const pieces = Math.min(same, GEAR_ELEMENT.maxPieces);
  return { pieces, atkPct: pieces * GEAR_ELEMENT.atkPct };
}

export interface SetEffects {
  /** % nhân vào chỉ số cuối, cộng dồn giữa các bộ. */
  readonly boost: Readonly<Record<SetBoostStat, number>>;
  /** Hiệu ứng 4 món; `techniqueId` là mã bộ. */
  readonly procs: readonly ResolvedProc[];
}

export function setEffects(
  gear: readonly { readonly templateId: string }[],
  data: SetData,
): SetEffects {
  const boost = { hp: 0, atk: 0, armor: 0, critDmg: 0 };
  const procs: ResolvedProc[] = [];
  for (const { set, count } of wornSets(gear, data)) {
    if (count >= SET_TWO)
      for (const [k, v] of Object.entries(set.two) as [SetBoostStat, number][]) boost[k] += v;
    if (count >= SET_FOUR) procs.push({ ...set.four, techniqueId: set.id, element: set.element });
  }
  return { boost, procs };
}
