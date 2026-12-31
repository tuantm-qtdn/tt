import type { RunResult } from "../../contracts/run.ts";
import { TOWER, TOWER_DOORS, type TowerDoor } from "../../data/tower.ts";
import type { EliteTrait, Zone } from "../../data/schema.ts";
import { Rng } from "../rng.ts";

/** Boss của một tầng. Sức mạnh là hệ số nhân lên boss của giới, nên cân bằng giới thì tháp theo. */
export interface TowerBoss {
  readonly id: string;
  /** Tầng 10: boss tinh anh. Tầng 5: phân thân yếu hơn của chính boss đó. */
  readonly elite: boolean;
  readonly hpMult: number;
  /** Nhân sát thương chạm và các đòn có vùng báo trước. */
  readonly damageMult: number;
  readonly cooldownMult: number;
  readonly traits: readonly EliteTrait[];
}

export interface TowerFloor {
  /** Tầng trong trọng, 1 đến 10. */
  readonly floor: number;
  /** Số yêu thú thường phải diệt hết. */
  readonly count: number;
  readonly perSec: number;
  readonly hpMult: number;
  /** Nhân sát thương chạm. */
  readonly damageMult: number;
  readonly monsters: readonly { readonly id: string; readonly weight: number }[];
  readonly boss: TowerBoss | null;
  /** Cửa đã chọn để vào tầng này; null là tầng không có cửa. */
  readonly door: TowerDoor | null;
  /** Tinh anh ra ngay đầu tầng. */
  readonly guards: readonly {
    readonly id: string;
    readonly hpMult: number;
    readonly damageMult: number;
    readonly traits: readonly EliteTrait[];
  }[];
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

const doorOf = (id: string | undefined): TowerDoor | null =>
  TOWER_DOORS.find((d) => d.id === id) ?? null;

/**
 * Các cửa trước tầng `floor` của trọng (2 tới 9), rút từ seed của trận nên client và server ra như
 * nhau. Rỗng là tầng không có cửa.
 */
export function towerDoors(seed: string, floor: number): readonly TowerDoor[] {
  if (floor < 2 || floor > TOWER.lastDoorFloor) return [];
  const rng = Rng.fromSeed(seed).fork(`thap-cua-${floor}`);
  const pool = TOWER_DOORS.filter((d) => floor !== TOWER.bossFloor || d.boss);
  const out: TowerDoor[] = [];
  while (out.length < TOWER.doors && pool.length > 0)
    out.push(...pool.splice(rng.int(0, pool.length - 1), 1));
  return out;
}

/**
 * Mười tầng của trọng tháp ứng với một giới. Client dựng trận và server kiểm kết quả cùng đọc từ đây.
 * `doors` là mã các cửa đã chọn, bắt đầu từ cửa vào tầng 2.
 */
export function towerFloors(zone: Zone, doors: readonly string[] = []): TowerFloor[] {
  // Yêu thú thường theo thứ tự xuất hiện trong giới, từ yếu tới mạnh.
  const normals = [...new Set(zone.waves.flatMap((w) => w.monsters.map((m) => m.id)))];
  const elites = [...new Set(zone.elites.map((e) => e.id))];
  const power = zone.tier > 1 ? TOWER.upperStages : TOWER.firstStage;
  return TOWER.mixes.map((mix, k) => {
    const floor = k + 1;
    const isTop = floor === TOWER.floors;
    const isMid = floor === TOWER.bossFloor;
    const door = k > 0 ? doorOf(doors[k - 1]) : null;
    const law = door?.law ?? {};
    const eliteCount = (floor >= power.eliteFrom ? (TOWER.elites[k] ?? 0) : 0) + (law.elites ?? 0);
    const boss = isTop ? TOWER.eliteBoss : isMid ? TOWER.boss : null;
    return {
      floor,
      door,
      count: Math.round(
        (boss ? boss.escorts : TOWER.count.base + TOWER.count.perFloor * floor) *
          power.count *
          (law.count ?? 1),
      ),
      perSec: r3(
        (TOWER.perSec.base + TOWER.perSec.perFloor * floor) * power.rate * (law.rate ?? 1),
      ),
      hpMult: r3(power.hpMult * (1 + TOWER.hpPerFloor * k)),
      damageMult: r3(power.damageMult * (1 + TOWER.damagePerFloor * k) * (law.damage ?? 1)),
      monsters: mix.map((i) => ({
        id: normals[Math.min(i, normals.length - 1)] ?? "",
        weight: 1,
      })),
      boss: boss
        ? {
            id: zone.boss.id,
            elite: isTop,
            hpMult: r3(power.hpMult * boss.hpMult),
            damageMult: r3(power.damageMult * boss.damageMult * (law.damage ?? 1)),
            cooldownMult: boss.cooldownMult,
            traits: boss.traits,
          }
        : null,
      guards: Array.from({ length: eliteCount }, (_, i) => ({
        id: elites[i % elites.length] ?? "",
        hpMult: r3(power.hpMult * (1 + TOWER.eliteHpPerFloor * k)),
        damageMult: r3(power.damageMult * (law.damage ?? 1)),
        traits: TOWER.guardTraits,
      })),
    };
  });
}

type Stage = Pick<Zone, "id" | "tier">;

/** Mọi giới, kể cả giới nhánh, xếp theo cấp: mỗi giới một trọng. */
const stagesOf = <T extends Stage>(zones: readonly T[]): T[] =>
  [...zones].sort((a, b) => a.tier - b.tier);

/** Trọng tháp (0..17) của một giới; -1 với mã lạ. */
export const towerStage = (zones: readonly Stage[], zoneId: string): number =>
  stagesOf(zones).findIndex((z) => z.id === zoneId);

/** Số tầng tính từ chân tháp: trọng 2 tầng 3 là tầng 13. */
export const towerFloorNo = (stage: number, floor: number): number => stage * TOWER.floors + floor;

/**
 * Trọng đầu luôn mở; trọng sau mở khi đã phá trọng trước. Trọng đã phá thì luôn mở, vì người leo từ
 * hồi tháp chỉ có 9 giới chính có thể đã phá trọng trên mà chưa phá trọng giới nhánh chen vào giữa.
 */
export function towerUnlocked(
  zones: readonly Stage[],
  clearedZones: readonly string[],
  zoneId: string,
): boolean {
  const s = towerStage(zones, zoneId);
  if (s <= 0) return s === 0;
  if (clearedZones.includes(zoneId)) return true;
  const below = stagesOf(zones)[s - 1];
  return below !== undefined && clearedZones.includes(below.id);
}

/** Số yêu thú thường và tinh anh tối đa có thể diệt khi đã vượt `cleared` tầng. */
export function towerLimits(
  zone: Zone,
  cleared: number,
  doors: readonly string[] = [],
): { kills: number; elites: number } {
  const seen = towerFloors(zone, doors).slice(0, cleared + 1);
  return {
    kills: seen.reduce((s, f) => s + f.count, 0),
    // Phân thân boss ở tầng 5 tính như một tinh anh.
    elites: seen.reduce((s, f) => s + f.guards.length + (f.boss && !f.boss.elite ? 1 : 0), 0),
  };
}

/**
 * Đồng hồ trận ít nhất phải tới đâu mới vượt được `cleared` tầng và diệt `kills` yêu thú thường.
 * Yêu thú ra dần theo `perSec` và phải diệt hết mới lên tầng, nên không cách đánh nào nhanh hơn.
 * Riêng tầng 10 chỉ cần hạ boss, đám hộ tống chưa ra hết cũng thắng.
 */
export function towerMinSec(
  zone: Zone,
  cleared: number,
  kills: number,
  doors: readonly string[] = [],
): number {
  const floors = towerFloors(zone, doors);
  const done = floors.slice(0, Math.min(cleared, TOWER.floors - 1));
  const next = floors[done.length];
  const spawned = done.reduce((s, f) => s + f.count, 0);
  const sec = done.reduce((s, f) => s + f.count / f.perSec + TOWER.breakSec, 0);
  const extra = Math.max(0, kills - spawned);
  // Lên tầng rồi mới nghỉ, nên chưa đánh tầng kế thì chưa tính nhịp nghỉ cuối.
  if (extra === 0 && cleared < TOWER.floors) return Math.max(0, sec - TOWER.breakSec);
  return sec + extra / (next?.perSec ?? 1);
}

/** Lỗi riêng của kết quả leo tháp. Bỏ trống `seed` thì không kiểm cửa có đúng là cửa đã hiện không. */
export function towerIssues(zone: Zone, r: RunResult, seed?: string): string[] {
  const issues: string[] = [];
  const cleared = r.floorsCleared;
  if (cleared === undefined) return ["leo tháp mà không gửi số tầng"];
  if ((r.status === "victory") !== (cleared === TOWER.floors))
    issues.push(`trạng thái ${r.status} không khớp ${cleared} tầng đã vượt`);
  if (r.bossKilled && cleared < TOWER.floors - 1) issues.push("hạ boss tinh anh khi chưa lên tới");
  const doors = r.doors ?? [];
  // Cửa tầng kế có thể đã chọn, có thể chưa.
  if (doors.length > cleared) issues.push(`chọn ${doors.length} cửa khi mới vượt ${cleared} tầng`);
  doors.forEach((id, i) => {
    const ok = seed === undefined ? doorOf(id) : towerDoors(seed, i + 2).some((d) => d.id === id);
    if (!ok) issues.push(`tầng ${i + 2} không có cửa "${id}"`);
  });
  // Nới 1 giây cho số làm tròn.
  const minSec = towerMinSec(zone, cleared, r.kills, doors);
  if (r.survivedSec + 1 < minSec)
    issues.push(
      `vượt ${cleared} tầng trong ${r.survivedSec}s, nhanh nhất là ${Math.ceil(minSec)}s`,
    );
  return issues;
}

/** Kết quả dùng để tính thưởng lâu dài: tinh anh và rương của tháp chỉ tính tới trần. */
export const towerRewarded = (r: RunResult): RunResult => ({
  ...r,
  elitesKilled: Math.min(r.elitesKilled, TOWER.rewardElites),
  chestsOpened: Math.min(r.chestsOpened, TOWER.rewardChests),
});

/** Thưởng một lần cho các tầng vượt lần đầu: từ sau `before` tới `after` trong một trọng. */
export function towerFirstClear(
  zone: Pick<Zone, "tier">,
  before: number,
  after: number,
): { floors: number; spiritStones: number; insight: number } {
  const out = { floors: 0, spiritStones: 0, insight: 0 };
  const fc = TOWER.firstClear;
  for (let f = before + 1; f <= after; f++) {
    const r = f === TOWER.floors ? fc.eliteBoss : f === TOWER.bossFloor ? fc.boss : fc.normal;
    out.floors++;
    out.spiritStones += r.spiritStones * zone.tier;
    out.insight += r.insight;
  }
  return out;
}
