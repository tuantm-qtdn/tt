/**
 * Thang sức mạnh của yêu thú. Một bậc là lên một giới, hoặc lên một độ khó ở cùng giới, nên giới A ở
 * độ khó X+1 ngang ngửa giới B kế tiếp ở độ khó X. Thêm giới mới chỉ cần thêm một cấp giới.
 */
export const LADDER = {
  /**
   * Chỉ số giới đầu so với khuôn vai trò yêu thú. Cấp đồ rơi ngẫu nhiên (dropLevelRange) làm người chơi
   * yếu hơn chừng 0,7 lần so với luôn rơi cấp cao nhất, mức này đã tính bù phần đó.
   */
  start: 1.1,
  /** Lên một giới: nhân máu, nhân sát thương. */
  zoneHp: 2.9,
  zoneDamage: 2.1,
  /** Lên một độ khó. Máu nhân ít hơn lên giới một chút vì độ khó cao còn đông và nhanh hơn. */
  modeHp: 2.3,
  modeDamage: 2,
} as const;

/** Nhân máu và sát thương yêu thú của giới cấp `tier` (đếm từ 1). */
export const zoneHpScale = (tier: number): number => LADDER.start * LADDER.zoneHp ** (tier - 1);
export const zoneDamageScale = (tier: number): number =>
  LADDER.start * LADDER.zoneDamage ** (tier - 1);

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Nhân máu và sát thương của độ khó thứ `step` sau Lịch luyện (đếm từ 1). */
export const modeHpMult = (step: number): number => r2(LADDER.modeHp ** step);
export const modeDamageMult = (step: number): number => r2(LADDER.modeDamage ** step);
