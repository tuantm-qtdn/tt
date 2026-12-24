import { HERBS } from "../data/alchemy.ts";
import { PET_EGG } from "../data/pets.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import { RUN_REWARDS } from "../data/run-rewards.ts";
import type { Zone } from "../data/schema.ts";
import type { Chest } from "../data/shop.ts";
import { type GeneratedItem, qualityWeights, rollDrop, rollQuality } from "./itemgen.ts";
import type { Rng } from "./rng.ts";
import { pickTechnique, scrollQuality } from "./technique-drops.ts";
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

/** Tỉ lệ từng phẩm, bằng đúng đồ rơi ở Lịch luyện của giới đó khi chưa có Cơ duyên. */
export function chestOdds(zone: Zone): { quality: QualityId; chance: number }[] {
  const weights = qualityWeights(0, zone.tier);
  const total = weights.reduce((a, b) => a + b, 0);
  return QUALITIES.map((q, i) => ({ quality: q.id, chance: (weights[i] ?? 0) / total }));
}

export const chestItemLevel = (zone: Zone): number => zone.tier * RUN_REWARDS.gear.itemLevelPerTier;

/** Thảo dược có trong rương. Loại chỉ boss và tinh anh rơi (`source`) thì phải đi map mới có. */
export const chestHerbs = (zone: Zone) =>
  HERBS.filter((h) => h.zoneTier <= zone.tier && h.source !== "boss");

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
  for (let i = 0; i < chest.rolls * times; i++) {
    const rolled = rollQuality(rng, 0, zone.tier);
    const quality = chest.id === "bi-tich" ? scrollQuality(zone, rolled) : rolled;
    if (chest.id === "trang-bi") {
      items.push(rollDrop(rng, { quality, itemLevel: chestItemLevel(zone), zoneId: zone.id }));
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
