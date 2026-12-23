import type { RunRules } from "../../data/schema.ts";

/** Linh khí cần để từ `level` lên `level + 1`. */
export function xpToNext(level: number, rules: RunRules): number {
  return rules.xpCurve.first + rules.xpCurve.step * (level - 1);
}

/** Cấp đạt được với tổng linh khí `totalXp`, bắt đầu từ cấp 1. */
export function levelForXp(totalXp: number, rules: RunRules): number {
  let level = 1;
  let left = totalXp;
  for (;;) {
    const need = xpToNext(level, rules);
    if (left < need) return level;
    left -= need;
    level++;
  }
}
