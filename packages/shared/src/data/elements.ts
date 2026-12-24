import type { ElementId } from "./schema.ts";

export const ELEMENTS: readonly { id: ElementId; name: string; color: string }[] = [
  { id: "kim", name: "Kim", color: "#E5E7EB" },
  { id: "moc", name: "Mộc", color: "#4ADE80" },
  { id: "thuy", name: "Thủy", color: "#60A5FA" },
  { id: "hoa", name: "Hỏa", color: "#F87171" },
  { id: "tho", name: "Thổ", color: "#D6A35C" },
];

/** A khắc B (mục 1.9): Kim khắc Mộc, Mộc khắc Thổ, Thổ khắc Thủy, Thủy khắc Hỏa, Hỏa khắc Kim. */
export const ELEMENT_COUNTERS: Readonly<Record<ElementId, ElementId>> = {
  kim: "moc",
  moc: "tho",
  tho: "thuy",
  thuy: "hoa",
  hoa: "kim",
};

/** Hệ của thần thông so với hệ của yêu thú trúng đòn. */
export const ELEMENT_MULTIPLIER = { counters: 1.25, countered: 0.8 } as const;

/**
 * Hệ của tu sĩ so với hệ của yêu thú: `dealt` nhân mọi đòn đánh ra (cộng với hệ của thần thông),
 * `taken` nhân đòn của yêu thú đó. Tu sĩ trái hệ vẫn qua được giới, chỉ khó hơn.
 */
export const AFFINITY = {
  counters: { dealt: 1.35, taken: 0.7 },
  neutral: { dealt: 1, taken: 1 },
  countered: { dealt: 0.85, taken: 1.15 },
} as const;
