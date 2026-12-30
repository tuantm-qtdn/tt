import { combatElement, ELEMENT_GENERATES } from "../../data/elements.ts";
import type { AspectId, CombatElement, ElementId, Zone } from "../../data/schema.ts";

/** Từ giới cấp này boss có nhiều hệ. */
export const MULTI_ELEMENT_TIER = 15;
/** Boss Vô tận nhiều hệ nhất, ở phút 60. */
export const MAX_BOSS_ELEMENTS = 6;

type ZoneElements = Pick<Zone, "element" | "aspect" | "tier">;

/**
 * Các hệ của boss theo thứ tự lộ ra, mỗi hệ một thanh máu. Trước cấp MULTI_ELEMENT_TIER chỉ có hệ của
 * giới. Từ cấp đó thêm hệ mà hệ giới sinh ra; `extra` (độ khó cao) thêm Quang ở giới cấp chẵn, Ám ở cấp lẻ.
 * Boss hệ Hỗn Độn luôn đi qua Quang và Ám trước.
 */
export function bossElements(zone: ZoneElements, extra = 0): readonly CombatElement[] {
  const own = combatElement(zone);
  if (zone.tier < MULTI_ELEMENT_TIER) return [own];
  if (own === "hon-don") return ["quang", "am", own];
  const light: AspectId = zone.tier % 2 === 0 ? "quang" : "am";
  return [own, ELEMENT_GENERATES[zone.element], ...(extra > 0 ? [light] : [])];
}

/** Boss Vô tận lượt thứ `turn` (đếm từ 1): mỗi lượt thêm một hệ, đủ sáu hệ thì kết bằng Hỗn Độn. */
export function endlessBossElements(zone: ZoneElements, turn: number): readonly CombatElement[] {
  const count = Math.min(MAX_BOSS_ELEMENTS, Math.max(1, turn));
  const own = combatElement(zone);
  const second: ElementId = ELEMENT_GENERATES[zone.element];
  const third = ELEMENT_GENERATES[second];
  const fourth = ELEMENT_GENERATES[third];
  const fives = own === zone.element ? [second, third] : [second, third, fourth];
  const rest = [...fives, "quang" as const, "am" as const].filter((e) => e !== own);
  if (own === "hon-don") return [...rest.slice(0, count - 1), own];
  const seq: CombatElement[] = [own, ...rest].slice(0, MAX_BOSS_ELEMENTS - 1);
  return [...seq, "hon-don" as const].slice(0, count);
}

/** Thanh máu đang đánh (đếm từ 0) khi boss còn `ratio` máu. */
export const bossBarAt = (ratio: number, bars: number): number =>
  Math.min(bars - 1, Math.max(0, Math.floor((1 - ratio) * bars + 1e-9)));

/** Phần còn lại 0..1 của thanh thứ `bar`. */
export const bossBarFill = (ratio: number, bars: number, bar: number): number =>
  Math.min(1, Math.max(0, ratio * bars - (bars - 1 - bar)));
