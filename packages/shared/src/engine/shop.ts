import { HERBS } from "../data/alchemy.ts";
import { GEAR_TEMPLATES } from "../data/equipment.ts";
import { GEAR_SETS } from "../data/gear-sets.ts";
import { PET_EGG, PETS } from "../data/pets.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import { RUN_REWARDS } from "../data/run-rewards.ts";
import type { Zone } from "../data/schema.ts";
import type { Chest } from "../data/shop.ts";
import {
  type GeneratedItem,
  plainGearOfZone,
  qualityWeights,
  rollDrop,
  rollQuality,
} from "./itemgen.ts";
import type { Rng } from "./rng.ts";
import { dropLevelRange } from "./run/rewards.ts";
import { pickTechnique, scrollQuality, techniquesIn } from "./technique-drops.ts";
import { scrollCode } from "./techniques.ts";

/** Giới quyết định giá và đồ trong rương: giới cấp cao nhất đã phá đảo ở Lịch luyện, chưa có thì giới đầu. */
export function chestZone(
  progress: readonly { zoneId: string; mode: string; cleared: boolean }[],
  zones: readonly Zone[],
): Zone {
  const first = zones[0];
  if (!first) throw new RangeError("không có giới nào trong dữ liệu");
  const cleared = new Set(
    progress.filter((p) => p.cleared && p.mode === "thuong").map((p) => p.zoneId),
  );
  return zones.reduce((best, z) => (cleared.has(z.id) && z.tier > best.tier ? z : best), first);
}

export const chestPrice = (chest: Chest, zone: Zone, times = 1): number =>
  chest.pricePerTier * zone.tier * times;

/** Phẩm một thứ trong rương từ phẩm rút được; bí tịch bị chặn theo giới. */
const chestQuality = (chest: Chest, zone: Zone, rolled: QualityId): QualityId =>
  chest.id === "bi-tich" ? scrollQuality(zone, rolled) : rolled;

/** Phẩm trang bị không theo giới, như đồ rơi ở Lịch luyện; các rương khác thì giới cao dễ ra phẩm tốt hơn. */
const qualityTier = (chest: Chest, zone: Zone): number => (chest.id === "trang-bi" ? 1 : zone.tier);

/** Tỉ lệ từng phẩm, bằng đúng đồ rơi ở Lịch luyện của giới đó khi chưa có Cơ duyên. */
export function chestOdds(chest: Chest, zone: Zone): { quality: QualityId; chance: number }[] {
  const weights = qualityWeights(0, qualityTier(chest, zone));
  const total = weights.reduce((a, b) => a + b, 0);
  const sums = new Map<QualityId, number>();
  QUALITIES.forEach((q, i) => {
    const got = chestQuality(chest, zone, q.id);
    sums.set(got, (sums.get(got) ?? 0) + (weights[i] ?? 0) / total);
  });
  return QUALITIES.map((q) => ({ quality: q.id, chance: sums.get(q.id) ?? 0 })).filter(
    (o) => o.chance > 0,
  );
}

/** Thảo dược có trong rương. Loại chỉ boss và tinh anh rơi (`source`) thì phải đi map mới có. */
export const chestHerbs = (zone: Zone) =>
  HERBS.filter((h) => h.zoneTier <= zone.tier && h.source !== "boss");

export interface ChestEntry {
  /** Mã thảo dược, công pháp, mẫu trang bị hoặc linh thú. */
  readonly id: string;
  /** Loại công pháp, ô trang bị hoặc mã bộ; hai rương còn lại không chia nhóm. */
  readonly group: string | null;
  readonly chance: number;
}

/** Như `rollDrop`: `setChance` ra món của bộ rơi ở giới này, còn lại là đồ thường của giới, mỗi mẫu đều nhau. */
function gearWeights(zone: Zone): { id: string; group: string; weight: number }[] {
  const set = GEAR_SETS.find((s) => s.zones.includes(zone.id));
  const pieces = GEAR_TEMPLATES.filter((t) => set && t.set === set.id);
  const plain = plainGearOfZone(zone.id);
  const setChance = set ? RUN_REWARDS.gear.setChance : 0;
  return [
    ...pieces.map((t) => ({
      id: t.id,
      group: t.set ?? t.slot,
      weight: setChance / pieces.length,
    })),
    ...plain.map((t) => ({ id: t.id, group: t.slot, weight: (1 - setChance) / plain.length })),
  ];
}

/**
 * Xác suất ra từng loại cho mỗi thứ rút từ rương, cho bảng tỉ lệ ở Bảo Các. Phải khớp `openChests`;
 * shop.test.ts mở thử ở mọi giới để so. Rương linh thú ra trứng, ở đây là con nở từ trứng.
 */
export function chestEntries(chest: Chest, zone: Zone): ChestEntry[] {
  const list = {
    duoc: () => chestHerbs(zone).map((h) => ({ id: h.id, group: null, weight: 1 })),
    "bi-tich": () =>
      techniquesIn(zone).map((x) => ({
        id: x.technique.id,
        group: x.technique.kind,
        weight: x.weight,
      })),
    "trang-bi": () => gearWeights(zone),
    "linh-thu": () => PETS.map((p) => ({ id: p.id, group: null, weight: p.eggWeight })),
  }[chest.id]();
  const total = list.reduce((s, x) => s + x.weight, 0);
  return list.map(({ id, group, weight }) => ({ id, group, chance: weight / total }));
}

export interface ChestLoot {
  readonly items: readonly GeneratedItem[];
  /** Thảo dược và bí tịch, gộp theo mã và phẩm. */
  readonly stacks: readonly { code: string; quality: QualityId; qty: number }[];
}

/** Mở `times` rương. Server gọi với seed của mình, giao diện chỉ hiện kết quả. */
export function openChests(rng: Rng, chest: Chest, zone: Zone, times: number): ChestLoot {
  const items: GeneratedItem[] = [];
  const stacks = new Map<string, { code: string; quality: QualityId; qty: number }>();
  const herbs = chestHerbs(zone);
  // Cấp trang bị ngẫu nhiên như đồ rơi ở Lịch luyện của giới này.
  const levels = dropLevelRange(zone.tier);
  const levelRng = rng.fork("cap-do");
  for (let i = 0; i < chest.rolls * times; i++) {
    const rolled = rollQuality(rng, 0, qualityTier(chest, zone));
    const quality = chestQuality(chest, zone, rolled);
    if (chest.id === "trang-bi") {
      const itemLevel = levelRng.int(levels.min, levels.max);
      items.push(rollDrop(rng, { quality, itemLevel, zoneId: zone.id }));
      continue;
    }
    const code =
      chest.id === "duoc"
        ? rng.pick(herbs).id
        : chest.id === "linh-thu"
          ? PET_EGG
          : scrollCode(pickTechnique(rng, zone).id);
    const cur = stacks.get(`${code}|${quality}`);
    if (cur) cur.qty++;
    else stacks.set(`${code}|${quality}`, { code, quality, qty: 1 });
  }
  return { items, stacks: [...stacks.values()] };
}
