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

export const ELEMENT_MULTIPLIER = { counters: 1.25, countered: 0.8 } as const;
