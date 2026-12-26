import { type CosmeticKind, outfitWith } from "@tt/shared";

/** Sáu ô của màn Ngoại trang. */
export type Tab = "robe" | "weapon" | "phantom" | CosmeticKind;
/** Món đang xem thử ở từng ô; null là tháo ra, bỏ trống là theo đồ đang mặc. */
export type Trying = Partial<Record<Tab, string | null>>;

/** Pháp tướng chỉ hiện khi mặc đủ bộ của nó, nên chọn pháp tướng là chọn luôn cả bộ. */
export function withSet(tab: Tab, id: string | null): Trying {
  const set = tab === "phantom" ? outfitWith(id) : undefined;
  return { [tab]: id, ...(set ? { robe: set.robe.id, weapon: set.weapon.id } : {}) };
}

/** Bấm xem thử một món: món bấm sau thắng, pháp tướng của bộ khác thì thôi xem. */
export function tryOn(old: Trying, tab: Tab, id: string | null): Trying {
  const { phantom, ...rest } = old;
  const stays =
    phantom === undefined ||
    (tab !== "robe" && tab !== "weapon") ||
    outfitWith(phantom)?.[tab].id === id;
  return { ...(stays ? old : rest), ...withSet(tab, id) };
}
