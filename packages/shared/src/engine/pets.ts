import type { PetView, RunPet } from "../contracts/pets.ts";
import type { GameData } from "../data/index.ts";
import { HERBS } from "../data/alchemy.ts";
import { type ByQuality, type Pet, PET_EGG, PET_RULES, PETS } from "../data/pets.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type { Rng } from "./rng.ts";
import { ZONES } from "../data/zones.ts";
import type { UnlockContext } from "./characters.ts";

const SPARE = "linh-sung-";
/** Mã kho chồng của con trùng. */
export const spareCode = (petId: string): string => `${SPARE}${petId}`;
/** Con trùng ứng với mã kho chồng, hoặc undefined. */
export const sparePet = (code: string): Pet | undefined =>
  code.startsWith(SPARE) ? PETS.find((p) => p.id === code.slice(SPARE.length)) : undefined;

const tierOf = (q: QualityId): number => QUALITIES.findIndex((x) => x.id === q);
export const atQuality = (v: ByQuality, q: QualityId): number => v[tierOf(q)] ?? v[0];
export const nextQuality = (q: QualityId): QualityId | null => QUALITIES[tierOf(q) + 1]?.id ?? null;

/** Tổng kinh nghiệm để đạt cấp L. */
export const petExpAt = (level: number): number => (PET_RULES.levelExp * level * (level - 1)) / 2;
export const petMaxLevel = (q: QualityId): number => atQuality(PET_RULES.maxLevel, q);

export function petLevel(exp: number, q: QualityId): number {
  const max = petMaxLevel(q);
  let level = 1;
  while (level < max && exp >= petExpAt(level + 1)) level++;
  return level;
}

/** Hệ số công của một cú vồ (chưa tính bạo kích, khắc hệ). */
export const petBite = (pet: Pet, q: QualityId, level: number): number =>
  pet.bite * (1 + PET_RULES.perLevel * (level - 1)) * atQuality(PET_RULES.qualityMult, q);

/** Kinh nghiệm một phần thức ăn cho linh sủng này; 0 là không ăn được. */
export function foodExp(pet: Pet, code: string, q: QualityId): number {
  if (sparePet(code)) return PET_RULES.spareExp * 3 ** tierOf(q);
  const herb = HERBS.find((h) => h.id === code);
  if (!herb) return 0;
  const base = PET_RULES.herbExp * 2 ** tierOf(q);
  return Math.floor(base * (herb.element === pet.element ? PET_RULES.sameElement : 1));
}

/** Cho ăn `qty` phần: dừng ở phần vừa đủ đầy cấp, không ăn phí. */
export function feedPet(
  pet: Pet,
  state: { readonly quality: QualityId; readonly exp: number },
  food: { readonly code: string; readonly quality: QualityId; readonly qty: number },
): { used: number; exp: number; stones: number } {
  const each = foodExp(pet, food.code, food.quality);
  const cap = petExpAt(petMaxLevel(state.quality));
  const room = Math.max(0, cap - state.exp);
  const used = each > 0 ? Math.min(food.qty, Math.ceil(room / each)) : 0;
  const gain = Math.min(room, used * each);
  return { used, exp: state.exp + gain, stones: gain * PET_RULES.stonesPerExp };
}

/**
 * Số con trùng cần để ghép ở phẩm này: con đang nuôi tính là một con. null là không ghép được
 * (đã Thần phẩm, hoặc cao hơn phẩm con đang nuôi nên không thể có).
 */
export function fuseNeed(main: QualityId, q: QualityId): number | null {
  if (!nextQuality(q) || tierOf(q) > tierOf(main)) return null;
  return q === main ? PET_RULES.fuseCopies - 1 : PET_RULES.fuseCopies;
}

/** Nhận thêm một con đã có: con phẩm cao hơn thay con đang nuôi, con còn lại vào kho. */
export const mergeCopy = (
  main: QualityId,
  got: QualityId,
): { readonly main: QualityId; readonly spare: QualityId } =>
  tierOf(got) > tierOf(main) ? { main: got, spare: main } : { main, spare: got };

export const hatchPet = (rng: Rng): Pet => rng.weighted(PETS, (p) => p.eggWeight);

/** Số linh sủng một tu sĩ mang được: Ngự thú sư hai con, tu sĩ khác một. */
export const petSlots = (characterId: string, data: GameData): 1 | 2 =>
  data.characters.find((c) => c.id === characterId)?.talent.kind === "summonPerLevel" ? 2 : 1;

/** Linh sủng theo tu sĩ này vào trận. */
export function carriedPets(
  pets: readonly PetView[],
  characterId: string,
  data: GameData,
): RunPet[] {
  const n = petSlots(characterId, data);
  return pets
    .filter((p) => p.slot !== null && p.slot <= n)
    .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0))
    .map((p) => ({ id: p.id, quality: p.quality, level: petLevel(p.exp, p.quality) }));
}

/** Đủ điều kiện kết khế ước chưa, và dòng mô tả. */
export function petUnlock(
  p: Pet,
  ctx: Omit<UnlockContext, "realmLevel">,
): { met: boolean; text: string } {
  const u = p.unlock;
  switch (u.kind) {
    case "default":
      return { met: true, text: "Có sẵn" };
    case "elites": {
      const n = ctx.elitesKilled ?? 0;
      return {
        met: n >= u.count,
        text: `Diệt ${u.count} tinh anh (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "wins": {
      const n = ctx.wins ?? 0;
      return {
        met: n >= u.count,
        text: `Thắng ${u.count} trận (${Math.min(n, u.count)}/${u.count})`,
      };
    }
    case "zoneCleared":
      return {
        met: (ctx.clearedZones ?? []).includes(u.zoneId),
        text: `Phá đảo ${ZONES.find((z) => z.id === u.zoneId)?.name ?? u.zoneId}`,
      };
    case "egg":
      return { met: false, text: "Chỉ nở từ trứng linh thú" };
  }
}

/** Số việc chờ ở màn Linh sủng: trứng chưa ấp và khế ước đã đủ điều kiện. */
export function petsWaiting(player: {
  readonly pets: readonly PetView[];
  readonly stacks: readonly { readonly code: string; readonly qty: number }[];
  readonly records: Omit<UnlockContext, "realmLevel">;
}): number {
  const eggs = player.stacks.filter((s) => s.code === PET_EGG).reduce((n, s) => n + s.qty, 0);
  const ready = PETS.filter(
    (p) => !player.pets.some((x) => x.id === p.id) && petUnlock(p, player.records).met,
  );
  return eggs + ready.length;
}
