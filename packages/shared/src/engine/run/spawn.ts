import type { Monster, SpawnWave, Zone } from "../../data/schema.ts";
import type { Rng } from "../rng.ts";

/** Đợt sinh đang chạy ở giây `t`; sau giờ thì giữ đợt cuối. */
export function waveAt(zone: Zone, t: number): SpawnWave {
  const last = zone.waves[zone.waves.length - 1];
  if (!last) throw new RangeError(`${zone.id}: không có đợt sinh nào`);
  return zone.waves.find((w) => t >= w.fromSec && t < w.toSec) ?? last;
}

/**
 * Tổng số yêu thú thường được phép sinh từ đầu trận tới giây `t` (chỉ tính tới hết giờ).
 * Bộ sinh ở client sinh đúng floor(spawnBudget) con, nên đây cũng là trần số yêu thú để kiểm tra kết quả.
 */
export function spawnBudget(zone: Zone, t: number): number {
  const until = Math.min(t, zone.durationSec);
  let total = 0;
  for (const w of zone.waves) {
    const span = Math.min(until, w.toSec) - w.fromSec;
    if (span > 0) total += span * w.perSec;
  }
  return Math.floor(total + 1e-9);
}

/** Tinh anh đã xuất hiện tới giây `t`. */
export function elitesSpawnedBy(zone: Zone, t: number): number {
  return zone.elites.filter((e) => e.atSec <= t).reduce((s, e) => s + e.count, 0);
}

/** Chọn yêu thú cho một lần sinh theo trọng số của đợt hiện tại. */
export function pickSpawn(
  rng: Rng,
  zone: Zone,
  t: number,
  monsters: ReadonlyMap<string, Monster>,
): { monster: Monster; hpScale: number; dmgScale: number } {
  const wave = waveAt(zone, t);
  const entry = rng.weighted(wave.monsters, (m) => m.weight);
  const monster = monsters.get(entry.id);
  if (!monster) throw new RangeError(`${zone.id}: không có yêu thú "${entry.id}"`);
  return { monster, hpScale: wave.hpScale, dmgScale: wave.dmgScale ?? 1 };
}
