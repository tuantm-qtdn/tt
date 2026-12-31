import type { CustomRules, ModeRules, RunMode } from "../../contracts/runs.ts";
import { difficultyOf } from "../../data/difficulties.ts";
import type { Zone } from "../../data/schema.ts";
import { TOWER } from "../../data/tower.ts";
import { Rng } from "../rng.ts";
import { waveAt } from "./spawn.ts";

/** Thiên kiếp vô tận dừng sinh thêm đợt mới ở mốc này (một giờ). */
export const ENDLESS_SEC = 3600;
/** Vô tận: cứ ngần này giây đồng hồ trận lại có một boss, tới mốc cuối là boss ở đúng một giờ. */
export const ENDLESS_BOSS_SEC = 600;
/** Thử thách ngày lần đầu trong ngày nhận thưởng gấp rưỡi. */
export const DAILY_REWARD_MULT = 1.5;

export const NORMAL_RULES: ModeRules = {
  hpMult: 1,
  damageMult: 1,
  speedMult: 1,
  densityMult: 1,
  durationSec: null,
  endless: false,
  rewardMult: 1,
  cultivationMult: null,
  bossCooldownMult: 1,
  bossExtraElements: 0,
  eliteExtra: 0,
  lootLuck: 0,
  itemLevelBonus: 0,
  minQuality: "pham",
  tower: false,
  perks: null,
};

/** Số nhân tu vi của trận: độ khó cao cho tu vi nhiều hơn các phần thưởng khác. */
export const cultivationMultOf = (r: ModeRules): number => r.cultivationMult ?? r.rewardMult;

/** Quy tắc của chế độ (trừ Thử thách ngày, xem dailyChallenge). */
export function modeRules(mode: RunMode, custom?: CustomRules): ModeRules {
  switch (mode) {
    case "thuong":
    case "ngay":
      return NORMAL_RULES;
    case "tam-ma":
    case "tuyet-dia":
    case "thien-phat":
    case "hon-don":
      return { ...NORMAL_RULES, ...difficultyOf(mode)?.rules };
    case "leo-thap":
      return { ...NORMAL_RULES, tower: true };
    case "vo-tan":
      return { ...NORMAL_RULES, endless: true, durationSec: ENDLESS_SEC };
    case "tu-tao": {
      const c = custom ?? { hpMult: 1, speedMult: 1, densityMult: 1, durationSec: 900 };
      return {
        ...NORMAL_RULES,
        hpMult: c.hpMult,
        damageMult: 1,
        speedMult: c.speedMult,
        densityMult: c.densityMult,
        durationSec: c.durationSec,
        rewardMult: 0,
      };
    }
  }
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Số lượt boss Vô tận đã tới giờ ra ở giây `t`. */
export const endlessBossesBy = (t: number): number =>
  Math.floor(Math.min(t, ENDLESS_SEC) / ENDLESS_BOSS_SEC);

/**
 * Tinh anh và boss Vô tận mạnh theo yêu thú thường cùng lúc, lấy đợt cuối của Lịch luyện làm mốc ×1.
 * Trước mốc đó thì nhỏ hơn 1. `zone` là giới đã qua modeZone.
 */
export function endlessPower(zone: Zone, t: number): { hp: number; damage: number } {
  const now = waveAt(zone, t);
  const base = waveAt(zone, zone.boss.atSec - 1);
  return {
    hp: r3(now.hpScale / base.hpScale),
    damage: r3((now.dmgScale ?? 1) / (base.dmgScale ?? 1)),
  };
}

/**
 * Giới đã áp chế độ: mật độ, thời lượng, và với vô tận thì thêm đợt mạnh dần sau mốc của giới.
 * Client sinh yêu thú theo giới này, server kiểm tra kết quả cũng theo giới này.
 */
export function modeZone(zone: Zone, rules: ModeRules): Zone {
  const density = (w: Zone["waves"][number]) => ({
    ...w,
    perSec: r3(w.perSec * rules.densityMult),
  });
  // Tháp sinh quái theo tầng (towerFloor), không theo đợt và mốc giờ.
  if (rules.tower) return { ...zone, durationSec: TOWER.maxSec, elites: [] };
  if (rules.endless) {
    const last = zone.waves[zone.waves.length - 1];
    const normals = [...new Set(zone.waves.flatMap((w) => w.monsters.map((m) => m.id)))];
    const extra: Zone["waves"] = [];
    const eliteIds = [...new Set(zone.elites.map((e) => e.id))];
    if (last) {
      for (let from = zone.durationSec, n = 1; from < ENDLESS_SEC; from += 120, n++) {
        extra.push({
          fromSec: from,
          toSec: Math.min(ENDLESS_SEC, from + 120),
          perSec: last.perSec + n,
          hpScale: r3(last.hpScale * 1.3 ** n),
          dmgScale: r3((last.dmgScale ?? 1) * 1.1 ** n),
          monsters: normals.map((id) => ({ id, weight: 1 })),
        });
      }
    }
    const waves = [...zone.waves, ...extra].map(density);
    const out = { ...zone, durationSec: ENDLESS_SEC, waves };
    const elites: Zone["elites"] = [...zone.elites];
    if (last) {
      for (let at = zone.durationSec + 300, n = 0; at < ENDLESS_SEC; at += 300, n++) {
        const id = eliteIds[n % eliteIds.length];
        const power = endlessPower(out, at);
        if (id)
          elites.push({
            atSec: at,
            id,
            count: 1 + Math.floor(n / 2),
            traits: ["shield"],
            hpScale: power.hp,
            dmgScale: power.damage,
          });
      }
    }
    return { ...out, elites };
  }
  const extra = (e: Zone["elites"][number]) => ({ ...e, count: e.count + rules.eliteExtra });
  const d = rules.durationSec;
  if (d === null || d === zone.durationSec)
    return { ...zone, waves: zone.waves.map(density), elites: zone.elites.map(extra) };
  const k = d / zone.durationSec;
  const t = (x: number) => Math.round(x * k);
  return {
    ...zone,
    durationSec: d,
    waves: zone.waves
      .map((w) => ({ ...density(w), fromSec: t(w.fromSec), toSec: t(w.toSec) }))
      .filter((w) => w.toSec > w.fromSec),
    elites: zone.elites.map((e) => ({ ...extra(e), atSec: t(e.atSec) })),
    boss: { ...zone.boss, atSec: d },
  };
}

/** Ngày theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD, từ mốc epoch ms. Thuật toán civil-from-days. */
export function vnDate(epochMs: number): string {
  const days = Math.floor((epochMs + 7 * 3600_000) / 86_400_000);
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}`;
}

/**
 * Thử thách ngày: seed cố định theo ngày; giới, tu sĩ và quy tắc bốc từ seed đó trong những gì
 * người chơi đã mở. Cùng ngày, cùng danh sách đã mở thì luôn ra cùng một thử thách.
 */
export function dailyChallenge(
  date: string,
  characters: readonly string[],
  /** Các giới tu sĩ được bốc đã mở: mỗi tu sĩ một cảnh giới. */
  zonesOf: (characterId: string) => readonly string[],
): { seed: string; zoneId: string; characterId: string; rules: ModeRules } {
  const seed = `daily-${date}`;
  const rng = Rng.fromSeed(seed).fork("rules");
  const characterId = characters[rng.int(0, Math.max(0, characters.length - 1))] ?? "kiem-tu";
  const zones = zonesOf(characterId);
  const zoneId = zones[rng.int(0, Math.max(0, zones.length - 1))] ?? "thanh-van-son";
  const pick = <T>(xs: readonly T[]): T => xs[rng.int(0, xs.length - 1)] as T;
  return {
    seed,
    zoneId,
    characterId,
    rules: {
      ...NORMAL_RULES,
      hpMult: pick([1, 1.25, 1.5]),
      speedMult: pick([1, 1.1, 1.2]),
      densityMult: pick([1, 1.3, 1.6]),
      rewardMult: DAILY_REWARD_MULT,
    },
  };
}
