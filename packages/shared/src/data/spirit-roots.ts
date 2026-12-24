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
