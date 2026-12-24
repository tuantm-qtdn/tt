import type { FurnaceView } from "../contracts/alchemy.ts";
import { DEFAULT_FURNACE, type Furnace, FURNACE_RULES, FURNACES, HERBS } from "../data/alchemy.ts";
import type { Recipe } from "../data/schema.ts";
import { ZONES } from "../data/zones.ts";

/** Phần đan lô cộng vào một mẻ luyện. */
export interface FurnaceBonus {
  readonly chance: number;
  readonly qualityUp: number;
}

export const furnaceById = (id: string): Furnace | undefined => FURNACES.find((f) => f.id === id);

const NO_MATCH: FurnaceBonus = { chance: 0, qualityUp: 0 };

/** Cộng dồn số thập phân lẻ rồi làm tròn để giao diện không hiện 0,07999. */
const round = (v: number) => Math.round(v * 1000) / 1000;

/** Lô cùng hệ với ít nhất một thảo dược của đan phương. */
export const furnaceMatches = (f: Furnace, recipe: Recipe): boolean =>
  f.element !== null &&
  recipe.herbs.some((h) => HERBS.find((x) => x.id === h.herb)?.element === f.element);

/** Phần lô cộng cho một đan phương; bỏ trống `recipe` thì chưa tính cùng hệ. */
export function furnaceBonus(id: string, level: number, recipe?: Recipe): FurnaceBonus {
  const f = furnaceById(id);
  if (!f) return { chance: 0, qualityUp: 0 };
  const match = recipe && furnaceMatches(f, recipe) ? FURNACE_RULES.match : NO_MATCH;
  return {
    chance: round(match.chance + f.chance + FURNACE_RULES.chancePerLevel * (level - 1)),
    qualityUp: round(match.qualityUp + f.qualityUp + FURNACE_RULES.qualityUpPerLevel * (level - 1)),
  };
}

/** Giá nâng từ `level` lên `level + 1`; null là đã tối đa. */
export function furnaceCost(
  f: Furnace,
  level: number,
): { linhThach: number; tinhThiet: number } | null {
  if (level >= FURNACE_RULES.maxLevel) return null;
  return {
    linhThach: FURNACE_RULES.stones * f.tier * level,
    tinhThiet: FURNACE_RULES.iron * f.tier * level,
  };
}

/** Lô có được khi phá đảo giới này lần đầu. */
export const furnaceOfZone = (zoneId: string): Furnace | undefined =>
  FURNACES.find((f) => f.zoneId === zoneId);

export const furnaceSource = (f: Furnace): string =>
  f.zoneId === null
    ? "Có sẵn"
    : `Boss ${ZONES.find((z) => z.id === f.zoneId)?.name ?? f.zoneId} rơi khi phá đảo lần đầu`;

/**
 * Các đan lô đang có. Suy từ giới đã phá đảo, nên ai phá đảo từ trước khi có đan lô cũng nhận đủ;
 * `levels` chỉ có những lô đã nâng. Lô đã chọn mà không còn (khôi phục bản sao lưu cũ) thì về lô có sẵn.
 */
export function ownedFurnaces(
  clearedZones: readonly string[],
  levels: Readonly<Record<string, number>>,
  selected: string,
): FurnaceView[] {
  const own = FURNACES.filter((f) => f.zoneId === null || clearedZones.includes(f.zoneId));
  const active = own.some((f) => f.id === selected) ? selected : DEFAULT_FURNACE;
  return own.map((f) => ({ id: f.id, level: levels[f.id] ?? 1, active: f.id === active }));
}

export const activeFurnace = (list: readonly FurnaceView[]): FurnaceView =>
  list.find((f) => f.active) ?? { id: DEFAULT_FURNACE, level: 1, active: true };
