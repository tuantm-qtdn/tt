import { playSecOf, type RunResult } from "../../contracts/run.ts";
import type { TowerPerks } from "../../contracts/runs.ts";
import { SKIP_DOOR, TOWER, TOWER_DOORS, type TowerDoor } from "../../data/tower.ts";
import type { EliteTrait, Zone } from "../../data/schema.ts";
import { Rng } from "../rng.ts";
import { towerPerks } from "../tower-tree.ts";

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
  /** Tầng tính từ chân tháp, 1 đến 200. */
  readonly no: number;
  /** Tầng trong trọng, 1 đến 10. */
  readonly floor: number;
  readonly zoneId: string;
  /** Số yêu thú thường phải diệt hết. */
  readonly count: number;
  readonly perSec: number;
  readonly hpMult: number;
  /** Nhân sát thương chạm. */
  readonly damageMult: number;
  /** Nhân linh khí mỗi con: trọng quen ít yêu thú hơn nhưng không làm yếu đi. */
  readonly xpMult: number;
  readonly monsters: readonly { readonly id: string; readonly weight: number }[];
  readonly boss: TowerBoss | null;
  /** Cửa đã chọn để vào tầng này; null là tầng không có cửa. */
  readonly door: TowerDoor | null;
  /** Tháp ấn nhận khi qua tầng, đã tính Tháp đồ. */
  readonly seals: number;
  /** Tinh anh ra ngay đầu tầng. */
  readonly guards: readonly {
    readonly id: string;
    readonly hpMult: number;
    readonly damageMult: number;
    readonly traits: readonly EliteTrait[];
  }[];
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

type Stage = Pick<Zone, "id" | "tier">;

/** Mọi giới, kể cả giới nhánh, xếp theo cấp: mỗi giới một trọng. */
const stagesOf = <T extends Stage>(zones: readonly T[]): T[] =>
  [...zones].sort((a, b) => a.tier - b.tier);

/** Trọng tháp (0..19) của một giới; -1 với mã lạ. */
export const towerStage = (zones: readonly Stage[], zoneId: string): number =>
  stagesOf(zones).findIndex((z) => z.id === zoneId);

/** Số tầng tính từ chân tháp: trọng 2 tầng 3 là tầng 13. */
export const towerFloorNo = (stage: number, floor: number): number => stage * TOWER.floors + floor;

/** Tổng số tầng của tháp. */
export const towerHeight = (zones: readonly unknown[]): number => zones.length * TOWER.floors;

/** Trọng (đếm từ 0) và tầng trong trọng (1..10) của tầng `no` tính từ chân tháp. */
const placeOf = (no: number): { stage: number; floor: number } => ({
  stage: Math.floor((no - 1) / TOWER.floors),
  floor: ((no - 1) % TOWER.floors) + 1,
});

/** Giới của tầng `no`; quá đỉnh thì là giới cuối. */
export function towerZone<T extends Stage>(zones: readonly T[], no: number): T {
  const list = stagesOf(zones);
  const z = list[Math.min(list.length - 1, placeOf(Math.max(1, no)).stage)];
  if (!z) throw new RangeError("tháp không có giới nào");
  return z;
}

/** Trận chưa nâng Tháp đồ, và mọi trận không ghi `perks`. */
const PLAIN = towerPerks([]);

/** Cửa Phi Thăng ở tầng `no`: bay tới đâu tùy Tháp đồ, nhưng không quá tầng 10 của trọng. */
function skipDoor(no: number, perks: TowerPerks): TowerDoor {
  const { stage, floor } = placeOf(no);
  const to = towerFloorNo(stage, Math.min(TOWER.floors, floor + perks.skipFloors));
  const n = to - no;
  return {
    id: SKIP_DOOR,
    name: "Cửa Phi Thăng",
    rule: `Bỏ qua ${n} tầng, không nhận linh khí và Tháp ấn của các tầng đó.`,
    reward: `Bay thẳng lên tầng ${to}, chọn ngay ${n} thần thông.`,
    boss: true,
    law: {},
    gift: { picks: n },
    to,
  };
}

/**
 * Các cửa trước tầng `no` (tính từ chân tháp), rút từ seed của trận nên client và server ra như
 * nhau. Rỗng là tầng không có cửa.
 */
export function towerDoors(
  seed: string,
  no: number,
  perks: TowerPerks | null = null,
): readonly TowerDoor[] {
  const { stage, floor } = placeOf(no);
  const p = perks ?? PLAIN;
  if (floor < 2 || floor > TOWER.lastDoorFloor) return [];
  if (stage < p.known && !TOWER.known.doorFloors.includes(floor)) return [];
  const rng = Rng.fromSeed(seed).fork(`thap-cua-${no}`);
  const pool = TOWER_DOORS.filter((d) => floor !== TOWER.bossFloor || d.boss);
  const out: TowerDoor[] = [];
  while (out.length < TOWER.doors && pool.length > 0)
    out.push(...pool.splice(rng.int(0, pool.length - 1), 1));
  // Rút sau cùng để nâng tỉ lệ không làm đổi hai cửa còn lại.
  if (floor < TOWER.lastDoorFloor && rng.chance(p.skipChance / 100))
    out[out.length - 1] = skipDoor(no, p);
  return out;
}

/** Một tầng của trọng ứng với `zone`. Client dựng trận và server kiểm kết quả cùng đọc từ đây. */
export function towerFloor(
  zone: Zone,
  floor: number,
  door: TowerDoor | null = null,
  perks: TowerPerks | null = null,
): TowerFloor {
  const p = perks ?? PLAIN;
  const stage = zone.tier - 1;
  const k = floor - 1;
  // Yêu thú thường theo thứ tự xuất hiện trong giới, từ yếu tới mạnh.
  const normals = [...new Set(zone.waves.flatMap((w) => w.monsters.map((m) => m.id)))];
  const elites = [...new Set(zone.elites.map((e) => e.id))];
  const power = stage > 0 ? TOWER.upperStages : TOWER.firstStage;
  const crowd = stage < p.known ? TOWER.known.count : 1;
  const isTop = floor === TOWER.floors;
  const isMid = floor === TOWER.bossFloor;
  const law = door?.law ?? {};
  const eliteCount = (floor >= power.eliteFrom ? (TOWER.elites[k] ?? 0) : 0) + (law.elites ?? 0);
  const boss = isTop ? TOWER.eliteBoss : isMid ? TOWER.boss : null;
  const t = TOWER.seals;
  const seals = eliteCount * t.guard + (isTop ? t.eliteBoss : isMid ? t.boss : 0);
  return {
    no: towerFloorNo(stage, floor),
    floor,
    zoneId: zone.id,
    door,
    count: Math.round(
      (boss ? boss.escorts : TOWER.count.base + TOWER.count.perFloor * floor) *
        power.count *
        crowd *
        (law.count ?? 1),
    ),
    perSec: r3((TOWER.perSec.base + TOWER.perSec.perFloor * floor) * power.rate * (law.rate ?? 1)),
    hpMult: r3(power.hpMult * (1 + TOWER.hpPerFloor * k)),
    damageMult: r3(power.damageMult * (1 + TOWER.damagePerFloor * k) * (law.damage ?? 1)),
    xpMult: 1 / crowd,
    monsters: (TOWER.mixes[k] ?? []).map((i) => ({
      id: normals[Math.min(i, normals.length - 1)] ?? "",
      weight: 1,
    })),
    boss: boss
      ? {
          id: zone.boss.id,
          elite: isTop,
          hpMult: r3(power.hpMult * boss.hpMult * (1 - p.bossCutPct / 100)),
          damageMult: r3(power.damageMult * boss.damageMult * (law.damage ?? 1)),
          cooldownMult: boss.cooldownMult,
          traits: boss.traits,
        }
      : null,
    seals: Math.round(seals * (1 + t.perStage * stage) * (1 + p.sealsPct / 100)),
    guards: Array.from({ length: eliteCount }, (_, i) => ({
      id: elites[i % elites.length] ?? "",
      hpMult: r3(power.hpMult * (1 + TOWER.eliteHpPerFloor * k)),
      damageMult: r3(power.damageMult * (law.damage ?? 1)),
      traits: TOWER.guardTraits,
    })),
  };
}

/** Mười tầng của một trọng khi không qua cửa nào. */
export const towerFloors = (zone: Zone): TowerFloor[] =>
  TOWER.mixes.map((_, k) => towerFloor(zone, k + 1));

/** Tầng `no` tính từ chân tháp; null khi đã quá đỉnh. */
export function towerFloorAt(
  zones: readonly Zone[],
  no: number,
  door: TowerDoor | null = null,
  perks: TowerPerks | null = null,
): TowerFloor | null {
  return no > towerHeight(zones)
    ? null
    : towerFloor(towerZone(zones, no), placeOf(no).floor, door, perks);
}

interface TowerClimb {
  readonly perks?: TowerPerks | null | undefined;
  /** Bỏ trống thì không kiểm cửa có đúng là cửa đã hiện không. */
  readonly seed?: string | undefined;
  readonly doors?: readonly string[] | undefined;
}

/**
 * Dựng lại đường leo từ các cửa đã chọn: những tầng đã đánh thật (bỏ các tầng bay qua), kể cả tầng
 * đang đánh dở, và những chỗ không khớp.
 */
export function towerPath(
  zones: readonly Zone[],
  cleared: number,
  climb: TowerClimb = {},
): { floors: TowerFloor[]; issues: string[] } {
  const perks = climb.perks ?? PLAIN;
  const doors = climb.doors ?? [];
  const floors: TowerFloor[] = [];
  const issues: string[] = [];
  const last = Math.min(cleared + 1, towerHeight(zones));
  let next = 0;
  for (let no = 1; no <= last; no++) {
    let door: TowerDoor | null = null;
    const offer = towerDoors(climb.seed ?? "", no, perks);
    const id = offer.length > 0 ? doors[next] : undefined;
    if (id !== undefined) {
      next++;
      const known =
        climb.seed !== undefined
          ? offer
          : [
              ...TOWER_DOORS,
              ...(placeOf(no).floor < TOWER.lastDoorFloor ? [skipDoor(no, perks)] : []),
            ];
      door = known.find((d) => d.id === id) ?? null;
      if (!door) issues.push(`tầng ${no} không có cửa "${id}"`);
      // Bay tới nơi là vào thẳng tầng đó, không qua cửa nào nữa.
      if (door?.to !== undefined) {
        no = door.to;
        door = null;
        if (no > last) issues.push(`bay tới tầng ${no} khi mới vượt ${cleared} tầng`);
      }
    }
    const f = towerFloorAt(zones, no, door, perks);
    if (f) floors.push(f);
  }
  if (next < doors.length) issues.push(`chọn ${doors.length} cửa khi mới gặp ${next} cửa`);
  return { floors, issues };
}

/** Trần của mọi con số trong kết quả khi đã đi hết `floors` (tầng cuối là tầng đang đánh). */
export function towerLimits(floors: readonly TowerFloor[]): {
  kills: number;
  elites: number;
  /** Số boss tinh anh ở tầng 10 mỗi trọng. */
  bosses: number;
} {
  return {
    kills: floors.reduce((s, f) => s + f.count, 0),
    // Phân thân boss ở tầng 5 tính như một tinh anh.
    elites: floors.reduce((s, f) => s + f.guards.length + (f.boss && !f.boss.elite ? 1 : 0), 0),
    bosses: floors.filter((f) => f.boss?.elite).length,
  };
}

/**
 * Đồng hồ trận ít nhất phải tới đâu mới qua hết các tầng trước tầng cuối của `floors` và diệt `kills`
 * yêu thú thường. Yêu thú ra dần theo `perSec`, nhanh nhất là gấp `rush.mult`, và phải diệt hết mới
 * lên tầng. Riêng tầng 10 mỗi trọng chỉ cần hạ boss, đám hộ tống chưa ra hết cũng qua.
 */
export function towerMinSec(floors: readonly TowerFloor[], cleared: number, kills: number): number {
  const rate = (f: TowerFloor) => f.perSec * TOWER.rush.mult;
  const done = floors.filter((f) => f.no <= cleared);
  const now = floors.find((f) => f.no > cleared);
  const spawn = done.reduce((s, f) => s + (f.boss?.elite ? 0 : f.count / rate(f)), 0);
  // Lên tầng rồi mới nghỉ, nên chưa đánh tầng kế thì chưa tính nhịp nghỉ cuối.
  const rests = Math.max(0, done.length - 1) * (TOWER.breakSec + TOWER.riseSec);
  const extra = Math.max(0, kills - done.reduce((s, f) => s + f.count, 0));
  return spawn + rests + (now ? extra / rate(now) : 0);
}

/** Lỗi riêng của kết quả leo tháp. */
export function towerIssues(
  zones: readonly Zone[],
  r: RunResult,
  path: { floors: readonly TowerFloor[]; issues: readonly string[] },
): string[] {
  const cleared = r.floorsCleared;
  if (cleared === undefined) return ["leo tháp mà không gửi số tầng"];
  const issues = [...path.issues];
  if ((r.status === "victory") !== (cleared === towerHeight(zones)))
    issues.push(`trạng thái ${r.status} không khớp ${cleared} tầng đã vượt`);
  // Boss tầng 10 ngã là qua tầng ngay trong bước đó.
  if (r.bossKilled !== cleared >= TOWER.floors)
    issues.push(`${r.bossKilled ? "đã" : "chưa"} hạ boss tinh anh mà vượt ${cleared} tầng`);
  // Nới 1 giây cho số làm tròn.
  const minSec = towerMinSec(path.floors, cleared, r.kills);
  if (r.survivedSec + 1 < minSec)
    issues.push(
      `vượt ${cleared} tầng trong ${r.survivedSec}s, nhanh nhất là ${Math.ceil(minSec)}s`,
    );
  return issues;
}

/** Tháp ấn của một lượt: tổng các tầng đã đánh qua. Tầng bay qua và tầng dở không có. */
export const towerSeals = (floors: readonly TowerFloor[], cleared: number): number =>
  floors.reduce((s, f) => s + (f.no <= cleared ? f.seals : 0), 0);

/** Số tầng đã vượt trong trọng thứ `stage` (đếm từ 0) khi đã vượt `cleared` tầng tính từ chân tháp. */
export const towerInStage = (cleared: number, stage: number): number =>
  Math.max(0, Math.min(TOWER.floors, cleared - stage * TOWER.floors));

/**
 * Kết quả và giới dùng để tính thưởng lâu dài. Phá xong trọng nào thì cả lượt tính như một trận thắng
 * ở giới của trọng cao nhất đã phá; tinh anh, rương và yêu thú chỉ tính tới trần.
 */
export function towerRewarded<T extends Stage>(
  zones: readonly T[],
  r: RunResult,
): { zone: T; result: RunResult } {
  const beaten = Math.floor((r.floorsCleared ?? 0) / TOWER.floors);
  return {
    zone: towerZone(zones, Math.max(1, beaten * TOWER.floors)),
    result: {
      ...r,
      status: beaten > 0 ? "victory" : r.status,
      kills: Math.min(r.kills, Math.ceil((playSecOf(r) / 60) * TOWER.rewardKillsPerMin)),
      elitesKilled: Math.min(r.elitesKilled, TOWER.rewardElites),
      chestsOpened: Math.min(r.chestsOpened, TOWER.rewardChests),
    },
  };
}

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
