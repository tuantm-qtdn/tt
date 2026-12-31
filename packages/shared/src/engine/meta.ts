import { OLD_META_COST } from "../data/meta.ts";
import type { GameData } from "../data/index.ts";
import type { ElementId, GearStat, MetaNode } from "../data/schema.ts";

export interface OwnedMeta {
  readonly nodeId: string;
  readonly level: number;
  /** Linh thạch đã trả cho nút này; thiếu nghĩa là mua hết từ trước khi đổi giá. */
  readonly spent?: number | null | undefined;
}

/** Giá để lên cấp `level + 1`. */
export const metaCost = (node: Pick<MetaNode, "cost">, level: number): number =>
  Math.round(node.cost.base * node.cost.growth ** level);

export type MetaBlock = "MAX" | "LOCKED" | "EXCLUSIVE";

/**
 * Lý do không mua được (null là mua được). Chưa mở nút trước (hoặc nút ở đầu kia đường tắt) thì không mua; nút cùng nhóm
 * `exclusive` đã mở thì phải Tẩy tủy mới đổi được.
 */
export function metaBlocker(
  node: MetaNode,
  owned: readonly OwnedMeta[],
  data: Pick<GameData, "metaNodes">,
): MetaBlock | null {
  const level = (id: string) => owned.find((o) => o.nodeId === id)?.level ?? 0;
  if (level(node.id) >= node.maxLevel) return "MAX";
  const opened = (id: string) => level(id) > 0;
  if (!node.requires.every(opened) && !node.anyOf?.some(opened)) return "LOCKED";
  if (
    node.exclusive &&
    data.metaNodes.some(
      (m) => m.id !== node.id && m.exclusive === node.exclusive && level(m.id) > 0,
    )
  )
    return "EXCLUSIVE";
  return null;
}

/** Linh thạch đã trả cho một nút. */
export function metaNodeSpent(o: OwnedMeta): number {
  if (o.spent != null) return o.spent;
  const old = OLD_META_COST.get(o.nodeId);
  let total = 0;
  if (old) for (let l = 0; l < o.level; l++) total += Math.round(old.base * old.growth ** l);
  return total;
}

/** Linh thạch đã tiêu cho cả cây: Tẩy tủy trả lại đúng số này. */
export const metaSpent = (owned: readonly OwnedMeta[]): number =>
  owned.reduce((sum, o) => sum + metaNodeSpent(o), 0);

export interface MetaEffects {
  readonly stats: Partial<Record<GearStat, number>>;
  readonly elementDamage: Partial<Record<ElementId, number>>;
  readonly rerolls: number;
  readonly banishes: number;
  /** % máu khi hồi sinh; 0 là không có. */
  readonly revivePct: number;
  readonly choices: number;
  readonly startPicks: number;
  readonly bossDamage: number;
  readonly healPct: number;
  /** Giây tụ lại cương khí; 0 là không có. */
  readonly wardSec: number;
  readonly expPct: number;
  readonly stonesPct: number;
  readonly insightPct: number;
  readonly extraHerbs: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function metaEffects(
  owned: readonly OwnedMeta[],
  data: Pick<GameData, "metaNodes">,
): MetaEffects {
  const stats: Partial<Record<GearStat, number>> = {};
  const elementDamage: Partial<Record<ElementId, number>> = {};
  const out = {
    rerolls: 0,
    banishes: 0,
    revivePct: 0,
    choices: 0,
    startPicks: 0,
    bossDamage: 0,
    healPct: 0,
    wardSec: 0,
    expPct: 0,
    stonesPct: 0,
    insightPct: 0,
    extraHerbs: 0,
  };
  for (const o of owned) {
    const node = data.metaNodes.find((x) => x.id === o.nodeId);
    if (!node || o.level <= 0) continue;
    const lv = Math.min(o.level, node.maxLevel);
    const e = node.effect;
    switch (e.kind) {
      case "stat":
        stats[e.stat] = r2((stats[e.stat] ?? 0) + e.perLevel * lv);
        break;
      case "stats":
        for (const s of e.stats) stats[s.stat] = r2((stats[s.stat] ?? 0) + s.value);
        break;
      case "element":
        elementDamage[e.element] = r2((elementDamage[e.element] ?? 0) + e.perLevel * lv);
        break;
      case "revive":
        out.revivePct = Math.min(100, out.revivePct + e.hpPctPerLevel * lv);
        break;
      case "ward":
        out.wardSec = wardSeconds(e, lv);
        break;
      case "herbs":
        out.extraHerbs += e.perLevel * lv;
        break;
      default:
        out[e.kind] = r2(out[e.kind] + e.perLevel * lv);
    }
  }
  return { stats, elementDamage, ...out };
}

/** Giây tụ lại cương khí ở cấp `level`. */
export const wardSeconds = (e: { base: number; perLevel: number }, level: number): number =>
  Math.max(5, e.base - e.perLevel * (level - 1));
