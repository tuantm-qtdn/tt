import type { PlayerRunStats } from "./stats.ts";
import type { TowerPerks } from "../contracts/runs.ts";
import { TOWER } from "../data/tower.ts";
import { TOWER_NODES, type TowerNode, type TowerNodeKind } from "../data/tower-tree.ts";
import { metaCost, type OwnedMeta } from "./meta.ts";

/** Nút này thuộc Tháp đồ chứ không phải Linh mạch (hai cây lưu chung bảng). */
export const isTowerNode = (id: string): boolean => TOWER_NODES.some((n) => n.id === id);

const levelOf = (owned: readonly OwnedMeta[], id: string): number =>
  owned.find((o) => o.nodeId === id)?.level ?? 0;

/** Lý do chưa nâng được; null là nâng được (chưa xét Tháp ấn). */
export function towerNodeBlocker(
  node: TowerNode,
  owned: readonly OwnedMeta[],
): "MAX" | "LOCKED" | null {
  if (levelOf(owned, node.id) >= node.maxLevel) return "MAX";
  return node.requires.every((r) => levelOf(owned, r) > 0) ? null : "LOCKED";
}

/** Tháp ấn đã tiêu cho cả cây, tính theo bảng giá hiện tại. */
export function towerTreeSpent(owned: readonly OwnedMeta[]): number {
  let total = 0;
  for (const n of TOWER_NODES)
    for (let l = 0; l < Math.min(levelOf(owned, n.id), n.maxLevel); l++) total += metaCost(n, l);
  return total;
}

/** Tổng hiệu ứng của cây theo loại. */
export function towerTreeTotal(owned: readonly OwnedMeta[], kind: TowerNodeKind): number {
  let sum = 0;
  for (const n of TOWER_NODES)
    if (n.effect.kind === kind)
      sum += n.effect.perLevel * Math.min(levelOf(owned, n.id), n.maxLevel);
  return sum;
}

/** Phần của Tháp đồ đi vào quy tắc trận. `known` là số trọng liền từ chân tháp đã phá. */
export function towerPerks(owned: readonly OwnedMeta[], known = 0): TowerPerks {
  const of = (k: TowerNodeKind) => towerTreeTotal(owned, k);
  return {
    skipChance: TOWER.skip.chance + of("skipChance"),
    skipFloors: TOWER.skip.floors + of("skipFloors"),
    bossCutPct: of("bossCut"),
    restPct: of("rest"),
    guardPct: of("guard"),
    sealsPct: of("seals"),
    known,
  };
}

/** Phần của Tháp đồ cộng vào chỉ số tu sĩ, chỉ gọi khi vào trận leo tháp. */
export function withTowerTree(stats: PlayerRunStats, owned: readonly OwnedMeta[]): PlayerRunStats {
  const of = (k: TowerNodeKind) => towerTreeTotal(owned, k);
  const revive = of("revive");
  return {
    ...stats,
    // Nhân thẳng vào chỉ số gốc, vì cộng vào % sát thương sẵn có thì về sau gần như không thấy gì.
    atk: stats.atk * (1 + of("might") / 100),
    maxHp: stats.maxHp * (1 + of("maxHp") / 100),
    bossDamage: stats.bossDamage + of("bossDamage"),
    startPicks: stats.startPicks + of("startPicks"),
    extraRerolls: stats.extraRerolls + of("rerolls"),
    mods: {
      ...stats.mods,
      cooldown: (stats.mods.cooldown ?? 0) + of("cooldown"),
    },
    secrets: revive > 0 ? [...stats.secrets, { kind: "revive", hpPct: revive }] : stats.secrets,
  };
}
