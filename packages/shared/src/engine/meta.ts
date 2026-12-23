import type { GameData } from "../data/index.ts";
import type { GearStat, MetaNode } from "../data/schema.ts";

export interface OwnedMeta {
  readonly nodeId: string;
  readonly level: number;
}

/** Giá linh thạch để lên cấp `level + 1`. */
export const metaCost = (node: MetaNode, level: number): number =>
  Math.round(node.cost.base * node.cost.growth ** level);

/** Lý do không mua được (null là mua được). Chưa mở nút trước thì không mua. */
export function metaBlocker(node: MetaNode, owned: readonly OwnedMeta[]): "MAX" | "LOCKED" | null {
  const lv = owned.find((o) => o.nodeId === node.id)?.level ?? 0;
  if (lv >= node.maxLevel) return "MAX";
  for (const r of node.requires)
    if ((owned.find((o) => o.nodeId === r)?.level ?? 0) < 1) return "LOCKED";
  return null;
}

export interface MetaEffects {
  readonly stats: Partial<Record<GearStat, number>>;
  readonly rerolls: number;
  readonly banishes: number;
  /** % máu khi hồi sinh; 0 là không có. */
  readonly revivePct: number;
}

export function metaEffects(
  owned: readonly OwnedMeta[],
  data: Pick<GameData, "metaNodes">,
): MetaEffects {
  const stats: Partial<Record<GearStat, number>> = {};
  let rerolls = 0;
  let banishes = 0;
  let revivePct = 0;
  for (const o of owned) {
    const node = data.metaNodes.find((x) => x.id === o.nodeId);
    if (!node || o.level <= 0) continue;
    const lv = Math.min(o.level, node.maxLevel);
    const e = node.effect;
    if (e.kind === "stat")
      stats[e.stat] = Math.round(((stats[e.stat] ?? 0) + e.perLevel * lv) * 100) / 100;
    else if (e.kind === "rerolls") rerolls += e.perLevel * lv;
    else if (e.kind === "banishes") banishes += e.perLevel * lv;
    else revivePct = Math.min(100, revivePct + e.hpPctPerLevel * lv);
  }
  return { stats, rerolls, banishes, revivePct };
}
