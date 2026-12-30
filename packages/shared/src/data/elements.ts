import type { AspectId, CombatElement, ElementId } from "./schema.ts";

export const ELEMENTS: readonly { id: ElementId; name: string; color: string }[] = [
  { id: "kim", name: "Kim", color: "#E5E7EB" },
  { id: "moc", name: "Mộc", color: "#4ADE80" },
  { id: "thuy", name: "Thủy", color: "#60A5FA" },
  { id: "hoa", name: "Hỏa", color: "#F87171" },
  { id: "tho", name: "Thổ", color: "#D6A35C" },
];

/** Ba hệ ngoài ngũ hành: không có trong linh căn, đồ rơi, linh mạch hay đan lô. */
export const ASPECTS: readonly { id: AspectId; name: string; color: string }[] = [
  { id: "quang", name: "Quang", color: "#FDE68A" },
  { id: "am", name: "Ám", color: "#C084FC" },
  { id: "hon-don", name: "Hỗn Độn", color: "#F0ABFC" },
];

/** Tên và màu của mọi hệ. */
export const elementInfo = (id: CombatElement) =>
  [...ELEMENTS, ...ASPECTS].find((e) => e.id === id);

/** Hệ dùng khi xét khắc chế: hệ ngoài ngũ hành nếu có, không thì hệ gốc. */
export const combatElement = (x: {
  readonly element: ElementId;
  readonly aspect?: AspectId | undefined;
}): CombatElement => x.aspect ?? x.element;

/** A khắc B (mục 1.9): Kim khắc Mộc, Mộc khắc Thổ, Thổ khắc Thủy, Thủy khắc Hỏa, Hỏa khắc Kim. */
export const ELEMENT_COUNTERS: Readonly<Record<ElementId, ElementId>> = {
  kim: "moc",
  moc: "tho",
  tho: "thuy",
  thuy: "hoa",
  hoa: "kim",
};

/** Quang và Ám khắc lẫn nhau. Hỗn Độn không ai khắc được. */
export const ASPECT_CLASHES: Readonly<Partial<Record<CombatElement, AspectId>>> = {
  quang: "am",
  am: "quang",
};

/** A sinh B: Kim sinh Thủy, Thủy sinh Mộc, Mộc sinh Hỏa, Hỏa sinh Thổ, Thổ sinh Kim. */
export const ELEMENT_GENERATES: Readonly<Record<ElementId, ElementId>> = {
  kim: "thuy",
  thuy: "moc",
  moc: "hoa",
  hoa: "tho",
  tho: "kim",
};

/** Trang bị cùng hệ với tu sĩ đang mặc: % nhân vào công mỗi món, tính tối đa `maxPieces` món. */
export const GEAR_ELEMENT = { atkPct: 5, maxPieces: 3 } as const;

/** Hệ của thần thông so với hệ của yêu thú trúng đòn. `clash` là thần thông Quang đánh Ám, Ám đánh Quang. */
export const ELEMENT_MULTIPLIER = { counters: 1.25, clash: 1.4, countered: 0.8 } as const;

/**
 * Thần thông ngoài ngũ hành mạnh hơn với mọi hệ khác: ngũ hành < Quang, Ám < Hỗn Độn. Độ hiếm của
 * công pháp ba hệ này giữ cân bằng.
 */
export const ASPECT_POWER: Readonly<Record<AspectId, number>> = {
  quang: 1.15,
  am: 1.15,
  "hon-don": 1.35,
};

/**
 * Hệ của tu sĩ so với hệ của yêu thú: `dealt` nhân mọi đòn đánh ra (cộng với hệ của thần thông),
 * `taken` nhân đòn của yêu thú đó. Tu sĩ trái hệ vẫn qua được giới, chỉ khó hơn.
 * `clash` là Quang gặp Ám: đánh đau hơn mà cũng đau hơn.
 */
export const AFFINITY = {
  counters: { dealt: 1.35, taken: 0.7 },
  clash: { dealt: 1.35, taken: 1.1 },
  neutral: { dealt: 1, taken: 1 },
  countered: { dealt: 0.9, taken: 1.1 },
} as const;
