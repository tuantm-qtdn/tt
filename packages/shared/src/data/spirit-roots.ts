/** Linh căn (mục 1.2): số hệ quyết định hệ số tu vi nhận sau trận. */
export const SPIRIT_ROOTS = [
  { elements: 1, name: "Thiên linh căn", cultivationMultiplier: 2.0 },
  { elements: 2, name: "Song linh căn", cultivationMultiplier: 1.5 },
  { elements: 3, name: "Tam linh căn", cultivationMultiplier: 1.0 },
  { elements: 4, name: "Tứ linh căn", cultivationMultiplier: 0.8 },
  { elements: 5, name: "Ngũ linh căn", cultivationMultiplier: 0.6 },
] as const;

/**
 * % sát thương mỗi hệ trong linh căn đem lại, theo quan hệ với hệ của tu sĩ. Nhiều hệ thì cộng dồn:
 * Ngũ linh căn luôn là +10%, bù cho tu vi chậm.
 */
export const ROOT_AFFINITY = {
  same: { name: "Cộng hưởng", damagePct: 10 },
  generates: { name: "Tương sinh", damagePct: 5 },
  neutral: { name: "Không ảnh hưởng", damagePct: 0 },
  counters: { name: "Xung đột", damagePct: -5 },
} as const;
export type RootRelation = keyof typeof ROOT_AFFINITY;

/**
 * Thức tỉnh trong trận. Mọi số ghi cho Thiên linh căn; nhiều hệ thì có đủ hiệu ứng của từng hệ nhưng
 * chia đều sức mạnh (xem rootShare). Nhịp kích hoạt, bán kính và thời gian thì không chia.
 */
export const ROOT_AWAKENING = {
  /** Phút 5 thức tỉnh, phút 10 mạnh lên, theo đồng hồ trận. */
  atSec: [300, 600],
  /** Leo tháp ngắn hơn và không đếm giờ: vượt xong ngần này tầng trong trọng. */
  atFloor: [3, 6],
  /** Lên cấp dễ ra thần thông hợp linh căn: trọng số thêm, cũng chia theo số hệ. */
  offerBonus: 1,
  kim: { damage: 4, everySec: 0.5, length: 300, radius: 16, beams: 3, spread: 0.3 },
  moc: { kills: 40, healPct: 4, below: 0.3, rescuePct: 25, rescueSec: 60 },
  thuy: { radius: 140, slowPct: 25, freezeEverySec: 12, freezeSec: 1.5 },
  hoa: { burnPct: 30, burnSec: 3, blastDamage: 3, blastRadius: 60, blastsPerSec: 5 },
  tho: { shieldPct: 12, everySec: 15, blastDamage: 10, blastRadius: 120, shove: 60 },
} as const;
