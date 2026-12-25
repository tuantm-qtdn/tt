import type { GameState } from "../contracts/player.ts";
import type { GameData } from "../data/index.ts";
import { TECHNIQUE_RULES } from "../data/techniques.ts";
import { breakthroughTarget, nextGate } from "./breakthrough.ts";
import type { CharacterRow } from "./characters.ts";
import { pendingDaoSeeds } from "./dao-seeds.ts";
import { metaBlocker, metaCost } from "./meta.ts";
import {
  scrollTechnique,
  techniqueBreakCheck,
  techniqueLayerCost,
  wornTechniques,
} from "./techniques.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";

/** Các việc người chơi làm được ngay, để giao diện báo mà không phải mở từng màn. */

type Player = NonNullable<GameState["player"]>;

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 0;

const owns = (player: Player, code: string): boolean =>
  player.stacks.some((s) => s.code === code && s.qty > 0);

/** Đủ thảo dược cho ít nhất một mẻ. Mỗi loại thảo dược trong một mẻ phải cùng phẩm. */
export function canCraft(player: Player, recipeId: string, data: GameData): boolean {
  const recipe = data.recipes.find((r) => r.id === recipeId);
  return (
    recipe !== undefined &&
    recipe.herbs.every((h) => player.stacks.some((s) => s.code === h.herb && s.qty >= h.qty))
  );
}

/** Đan độ kiếp kế tiếp của một tu sĩ, khi chưa có viên nào mà đã đủ nguyên liệu luyện. */
export function craftableGatePill(
  player: Player,
  row: CharacterRow,
  data: GameData,
): string | null {
  const pill = nextGate(row.realmLevel, data.realms)?.breakthrough?.pill;
  return pill && !owns(player, pill) && canCraft(player, pill, data) ? pill : null;
}

/** Số loại đan độ kiếp nên luyện, tính trên mọi tu sĩ đã mở. */
export const gatePillsToCraft = (player: Player, data: GameData): number =>
  new Set(
    player.characters
      .filter((c) => c.unlocked)
      .flatMap((c) => craftableGatePill(player, c, data) ?? []),
  ).size;

/** Đang ở bình cảnh và đã có đan: độ kiếp được ngay. */
export function canBreakthrough(player: Player, row: CharacterRow, data: GameData): boolean {
  const pill = breakthroughTarget(row.realmLevel, row.cultivationExp, data.realms)?.breakthrough
    ?.pill;
  return pill !== undefined && owns(player, pill);
}

/** Số nút Linh mạch mua được với linh thạch đang có (xét từng nút). */
export function metaToBuy(player: Player, data: GameData): number {
  const stones = player.currencies["linh-thach"] ?? 0;
  return data.metaNodes.filter((m) => {
    const level = player.meta.find((o) => o.nodeId === m.id)?.level ?? 0;
    return metaBlocker(m, player.meta, data) === null && metaCost(m, level) <= stones;
  }).length;
}

/** Số lần chọn Đạo chủng còn nợ của mọi tu sĩ đã mở. */
export const daoSeedsToPick = (player: Player, data: GameData): number =>
  player.characters
    .filter((c) => c.unlocked)
    .reduce((n, c) => n + pendingDaoSeeds(c.daoSeeds, c.realmLevel, data).length, 0);

/** Thứ người chơi đang có để xét đột phá công pháp; công pháp học chung nên lấy tu sĩ cao nhất. */
export const breakResources = (player: Player) => ({
  realmLevel: Math.max(0, ...player.characters.filter((c) => c.unlocked).map((c) => c.realmLevel)),
  insight: player.currencies["ngo-dao"] ?? 0,
  stones: player.currencies["linh-thach"] ?? 0,
});

/** Việc ở màn Công pháp cho một tu sĩ. */
export function techniquesToDo(player: Player, row: CharacterRow, data: GameData) {
  const kindOf = (id: string) => data.techniques.find((t) => t.id === id)?.kind;
  const worn = wornTechniques(player.techniques, row.techniques);
  let empty = 0;
  for (const [kind, slots] of Object.entries(TECHNIQUE_RULES.slots)) {
    const used = worn.filter((t) => kindOf(t.techniqueId) === kind).length;
    const spare = player.techniques.filter(
      (t) => kindOf(t.techniqueId) === kind && !row.techniques.includes(t.techniqueId),
    ).length;
    empty += Math.min(Math.max(0, slots - used), spare);
  }
  const learn = new Set(
    player.stacks.flatMap((s) => {
      const id = scrollTechnique(s.code);
      if (!id || s.qty <= 0 || !kindOf(id)) return [];
      const known = player.techniques.find((t) => t.techniqueId === id);
      return known && tierOf(known.quality) >= tierOf(s.quality) ? [] : [id];
    }),
  ).size;
  const insight = player.currencies["ngo-dao"] ?? 0;
  const upgrade = worn.filter(
    (t) =>
      t.layer < TECHNIQUE_RULES.maxLayer &&
      techniqueLayerCost(t.layer, t.quality, t.mastery) <= insight,
  ).length;
  const have = breakResources(player);
  const breaks = worn.filter((t) => techniqueBreakCheck(t, have).ok).length;
  return { /** Ô trống lắp được ngay. */ empty, /** Bí tịch nên học. */ learn, upgrade, breaks };
}
