import { ELEMENTS } from "../../data/elements.ts";
import { rootSource } from "../spirit-root.ts";
import { playSecOf, RunResult } from "../../contracts/run.ts";
import { OUTFITS } from "../../data/wardrobe.ts";
import { PETS } from "../../data/pets.ts";
import type { Zone } from "../../data/schema.ts";
import { type Catalog, maxLevelOf } from "./catalog.ts";
import { elitesSpawnedBy, spawnBudget } from "./spawn.ts";
import { endlessBossesBy, modeZone } from "./modes.ts";
import { MAX_TEMPO_RATE } from "../../data/tempo.ts";
import { towerIssues, towerLimits, towerPath } from "./tower.ts";
import { TOWER } from "../../data/tower.ts";
import type { ModeRules } from "../../contracts/runs.ts";
import { SINGLE_SLOTS } from "./slots.ts";
import { levelForXp } from "./xp.ts";
import { GEAR_CAPS } from "../stats.ts";

/** Số bị động tối đa trước khi chia ô theo nguồn. */
const OLD_MAX_PASSIVES = 6;

export interface RunConfig {
  readonly zoneId: string;
  readonly characterId: string;
  /** Quy tắc chế độ lúc vào trận; bỏ trống là Lịch luyện. */
  readonly rules?: ModeRules | undefined;
  /** Seed của trận, để kiểm cửa tháp đã chọn; bỏ trống thì chỉ kiểm mã cửa. */
  readonly seed?: string | undefined;
}

export type RunValidation =
  | { readonly ok: true; readonly result: RunResult }
  | { readonly ok: false; readonly issues: string[] };

/**
 * Kiểm tra kết quả trận client gửi có hợp lý không (mục 2.8). Chỉ một người chơi nên đây là
 * chống lỗi, không phải chống gian lận: mọi trần đều nới rộng, chỉ bắt số vô lý.
 */
export function validateRunResult(input: unknown, config: RunConfig, cat: Catalog): RunValidation {
  const parsed = RunResult.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    };
  }
  const r = parsed.data;
  const issues: string[] = [];
  const rules = cat.data.runRules;
  const baseZone: Zone | undefined = cat.data.zones.find((z) => z.id === config.zoneId);
  if (!baseZone) return { ok: false, issues: [`không có giới "${config.zoneId}"`] };
  const zone = config.rules ? modeZone(baseZone, config.rules) : baseZone;
  if (config.rules?.endless && r.status === "victory")
    issues.push("Thiên kiếp vô tận không có kết thúc thắng");
  if (!cat.data.characters.some((c) => c.id === config.characterId)) {
    issues.push(`không có tu sĩ "${config.characterId}"`);
  }

  const maxSec = zone.durationSec + rules.bossFightMaxSec;
  if (r.survivedSec > maxSec)
    issues.push(`sống ${r.survivedSec}s, vượt thời lượng tối đa ${maxSec}s`);

  // Nới 1 giây cho số làm tròn.
  const playSec = playSecOf(r);
  if (playSec > r.survivedSec + 1 || r.survivedSec > playSec * MAX_TEMPO_RATE + 1)
    issues.push(`chơi ${playSec}s mà đồng hồ trận là ${r.survivedSec}s`);

  let tower: ReturnType<typeof towerLimits> | null = null;
  if (config.rules?.tower) {
    const path = towerPath(cat.data.zones, r.floorsCleared ?? 0, {
      perks: config.rules.perks,
      seed: config.seed,
      doors: r.doors,
    });
    tower = towerLimits(path.floors);
    issues.push(...towerIssues(cat.data.zones, r, path));
  }
  // Vô tận: chỉ boss đầu tiên từ mốc boss của giới trở đi tính là hạ boss, các boss khác tính như tinh anh.
  const extraBosses = config.rules?.endless ? endlessBossesBy(r.survivedSec) : 0;
  const elitesMax = tower?.elites ?? elitesSpawnedBy(zone, r.survivedSec) + extraBosses;
  if (r.elitesKilled > elitesMax)
    issues.push(`diệt ${r.elitesKilled} tinh anh, tới lúc đó chỉ có ${elitesMax}`);

  const bossOut = tower !== null || r.survivedSec >= zone.boss.atSec;
  if (r.bossKilled && !bossOut) issues.push("hạ boss trước khi boss xuất hiện");
  if (r.status === "victory" && !r.bossKilled) issues.push("thắng mà chưa hạ boss");

  // kills là số yêu thú thường; tinh anh và boss tính riêng.
  const killsMax = tower?.kills ?? spawnBudget(zone, r.survivedSec);
  if (r.kills > killsMax)
    issues.push(`diệt ${r.kills} yêu thú, trần sinh tới ${r.survivedSec}s là ${killsMax}`);

  const normals = cat.data.monsters.filter((m) => m.tier === "normal");
  const elites = cat.data.monsters.filter((m) => m.tier === "elite");
  const maxXp = (list: typeof normals) => list.reduce((m, x) => Math.max(m, x.xp), 0);
  // Bị động trong trận cộng phần linh khí từ trang bị, Linh mạch (đã có trần ở computeStats).
  const maxGrowth =
    GEAR_CAPS.growth +
    Math.max(
      0,
      ...cat.data.passiveSkills.filter((p) => p.stat === "growth").flatMap((p) => p.values),
    );
  // Mùa Thu ở Kiến Mộc Thần Khư cho linh khí nhiều hơn.
  const seasons = (z: Zone) => (z.mechanic?.kind === "seasons" ? z.mechanic.xpMult : 1);
  // Lượt leo tháp đi qua nhiều giới, và trọng quen thì mỗi con cho nhiều linh khí hơn.
  const zoneXp = tower
    ? Math.max(...cat.data.zones.map(seasons)) / TOWER.known.count
    : seasons(baseZone);
  const xpCap =
    (r.kills * maxXp(normals) + r.elitesKilled * maxXp(elites)) * (1 + maxGrowth / 100) * zoneXp;
  const levelMax = levelForXp(xpCap, rules);
  if (r.level > levelMax) issues.push(`cấp ${r.level} cao hơn mức linh khí cho phép (${levelMax})`);

  const chestsMax =
    r.elitesKilled + (tower?.bosses ?? (r.bossKilled ? 1 : 0)) + rules.maxBonusChests;
  if (r.chestsOpened > chestsMax) issues.push(`mở ${r.chestsOpened} rương, tối đa ${chestsMax}`);

  // Kết quả không ghi chiêu nào ở ô nào, nên đếm theo loại: pháp bảo mang thần thông hợp kích hoặc
  // công pháp đều được. Bản cũ còn mở trên máy người chơi cho tới 6 bị động.
  const count = { innate: 0, artifact: 0, technique: 0, pool: 0, passive: 0 };
  const seen = new Set<string>();
  for (const s of r.finalSkills) {
    if (seen.has(s.id)) issues.push(`thần thông "${s.id}" xuất hiện hai lần`);
    seen.add(s.id);
    const def = cat.actives.get(s.id) ?? cat.passives.get(s.id);
    if (!def) {
      issues.push(`không có thần thông "${s.id}"`);
      continue;
    }
    const active = cat.actives.get(s.id);
    if (!active) count.passive++;
    else if (active.innate) count.innate++;
    else if (active.artifact) count.artifact++;
    else if (active.technique) count.technique++;
    else count.pool++;
    if (s.level > maxLevelOf(def))
      issues.push(`"${s.id}" cấp ${s.level} vượt tối đa ${maxLevelOf(def)}`);
  }
  const actives = count.innate + count.artifact + count.technique + count.pool;
  const maxActives = rules.maxActiveSkills + SINGLE_SLOTS.length;
  if (actives > maxActives) issues.push(`${actives} thần thông công kích, tối đa ${maxActives}`);
  if (count.innate > 1) issues.push(`${count.innate} chiêu tu sĩ, tối đa 1`);
  if (count.artifact > 1) issues.push(`${count.artifact} chiêu pháp bảo, tối đa 1`);
  if (count.technique > 3) issues.push(`${count.technique} thần thông công pháp, tối đa 3`);
  if (count.pool > rules.maxActiveSkills + 1)
    issues.push(`${count.pool} thần thông hợp kích, tối đa ${rules.maxActiveSkills + 1}`);
  const maxPassives = Math.max(rules.maxPassiveSkills, OLD_MAX_PASSIVES);
  if (count.passive > maxPassives) issues.push(`${count.passive} bị động, tối đa ${maxPassives}`);

  const procOwners = new Set([
    ...cat.data.techniques.filter((t) => t.proc).map((t) => t.id),
    ...cat.data.gearSets.map((x) => x.id),
    ...OUTFITS.map((o) => o.weapon.id),
    ...ELEMENTS.map((e) => rootSource(e.id)),
  ]);
  for (const id of Object.keys(r.damageBySkill)) {
    if (!cat.actives.has(id) && !PETS.some((p) => p.id === id) && !procOwners.has(id))
      issues.push(`sát thương ghi cho "${id}" không phải thần thông công kích`);
  }

  return issues.length ? { ok: false, issues } : { ok: true, result: r };
}
