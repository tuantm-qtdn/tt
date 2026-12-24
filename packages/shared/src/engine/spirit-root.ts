import { ELEMENT_COUNTERS, ELEMENT_GENERATES, ELEMENTS } from "../data/elements.ts";
import type { ElementId } from "../data/schema.ts";
import { ROOT_AFFINITY, type RootRelation, SPIRIT_ROOTS } from "../data/spirit-roots.ts";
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

/** Số lần được roll lại linh căn của mỗi tu sĩ, trước trận đầu của tu sĩ đó (mục 1.2). */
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

/** Một hệ trong linh căn hợp hay xung với hệ của tu sĩ. */
export function rootRelation(root: ElementId, own: ElementId): RootRelation {
  if (root === own) return "same";
  if (ELEMENT_GENERATES[root] === own) return "generates";
  return ELEMENT_COUNTERS[root] === own ? "counters" : "neutral";
}

/** Tổng % sát thương linh căn đem lại cho tu sĩ hệ `own`. */
export const rootDamagePct = (elements: readonly ElementId[], own: ElementId): number =>
  elements.reduce((sum, e) => sum + ROOT_AFFINITY[rootRelation(e, own)].damagePct, 0);

/**
 * Linh căn của tu sĩ đã mở từ thời cả hồ sơ dùng chung một linh căn: giữ nguyên số hệ nên hệ số tu
 * vi không đổi, và luôn có hệ của tu sĩ. Thiếu thì thay vào chỗ hệ kém hợp nhất.
 */
export function inheritSpiritRoot(shared: SpiritRoot, own: ElementId): SpiritRoot {
  if (shared.elements.includes(own)) return shared;
  const value = (e: ElementId) => ROOT_AFFINITY[rootRelation(e, own)].damagePct;
  const worst = [...shared.elements].sort((a, b) => value(a) - value(b))[0];
  const kept = new Set([...shared.elements.filter((e) => e !== worst), own]);
  return { elements: ELEMENTS.map((e) => e.id).filter((id) => kept.has(id)) };
}
