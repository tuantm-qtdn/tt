import { realmPower } from "./realms.ts";

/**
 * Thang sức mạnh của yêu thú. Một bậc là lên một giới, hoặc lên một độ khó ở cùng giới, nên giới A ở
 * độ khó X+1 ngang ngửa giới B kế tiếp ở độ khó X. Thêm giới mới chỉ cần thêm một cấp giới.
 */
export const LADDER = {
  /** Chỉ số giới đầu so với khuôn vai trò yêu thú. */
  start: 1.5,
  /** Lên một giới: nhân máu, nhân sát thương. */
  zoneHp: 2.9,
  zoneDamage: 2.1,
  /** Lên một độ khó. Máu nhân ít hơn lên giới một chút vì độ khó cao còn đông và nhanh hơn. */
  modeHp: 2.3,
  modeDamage: 2,
} as const;

/**
 * Bậc cảnh giới người chơi thường có lúc mới vào giới thứ i trên thang, đo bằng bot. Cảnh giới nhân vào
 * sức tu sĩ nên yêu thú nhân cùng mức ở bậc này: theo kịp thì độ khó như cũ, chểnh mảng tu luyện thì khó hơn.
 */
const REALM_AT_ZONE = [
  0, 4, 8, 12, 17, 21, 27, 28, 31, 34, 37, 40, 42, 44, 46, 48, 50, 51, 53, 54,
] as const;
export const zoneRealmPower = (tier: number): number =>
  realmPower(REALM_AT_ZONE[Math.min(tier, REALM_AT_ZONE.length) - 1] ?? 0);

/** Nhân máu và sát thương yêu thú của giới cấp `tier` (đếm từ 1). */
export const zoneHpScale = (tier: number): number =>
  LADDER.start * LADDER.zoneHp ** (tier - 1) * zoneRealmPower(tier);
export const zoneDamageScale = (tier: number): number =>
  LADDER.start * LADDER.zoneDamage ** (tier - 1) * zoneRealmPower(tier);

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Nhân máu và sát thương của độ khó thứ `step` sau Lịch luyện (đếm từ 1). */
export const modeHpMult = (step: number): number => r2(LADDER.modeHp ** step);
export const modeDamageMult = (step: number): number => r2(LADDER.modeDamage ** step);
