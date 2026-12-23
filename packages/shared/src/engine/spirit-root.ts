import { ELEMENTS } from "../data/elements.ts";
import type { ElementId } from "../data/schema.ts";
import { SPIRIT_ROOTS } from "../data/spirit-roots.ts";
import type { Rng } from "./rng.ts";

export interface SpiritRoot {
  /** Các hệ, theo thứ tự Kim, Mộc, Thủy, Hỏa, Thổ. */
  readonly elements: readonly ElementId[];
}

/** Tỉ lệ ra từng loại linh căn theo số hệ: hiếm nhất là Thiên linh căn. */
export const SPIRIT_ROOT_WEIGHTS: Readonly<Record<number, number>> = {
  1: 5,
  2: 15,
  3: 40,
  4: 25,
  5: 15,
};

/** Số lần được roll lại linh căn khi tạo hồ sơ (mục 1.2). */
export const SPIRIT_ROOT_REROLLS = 3;

export function rollSpiritRoot(rng: Rng): SpiritRoot {
  const count = rng.weighted(
    SPIRIT_ROOTS.map((r) => r.elements),
    (n) => SPIRIT_ROOT_WEIGHTS[n] ?? 0,
  );
  const picked = new Set(rng.shuffle(ELEMENTS.map((e) => e.id)).slice(0, count));
  return { elements: ELEMENTS.map((e) => e.id).filter((id) => picked.has(id)) };
}

export function spiritRootInfo(root: SpiritRoot) {
  const info = SPIRIT_ROOTS.find((r) => r.elements === root.elements.length);
  if (!info) throw new RangeError(`linh căn ${root.elements.length} hệ không có trong dữ liệu`);
  return info;
}
