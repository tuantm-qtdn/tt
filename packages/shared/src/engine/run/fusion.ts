import type { Fusion } from "../../data/schema.ts";
import type { Rng } from "../rng.ts";
import { type Catalog, maxLevelOf } from "./catalog.ts";
import type { LevelUpChoice } from "./levelup.ts";
import type { RunSkillState } from "./state.ts";

/** Công thức đang đủ điều kiện: thần thông gốc cấp tối đa và có bị động đi kèm. */
export function availableFusions(state: RunSkillState, cat: Catalog): Fusion[] {
  const actives = new Map(state.actives.map((s) => [s.id, s.level]));
  const passives = new Set(state.passives.map((s) => s.id));
  return cat.data.fusions.filter((f) => {
    const skill = cat.actives.get(f.skill);
    const lv = actives.get(f.skill);
    return (
      skill !== undefined &&
      lv === maxLevelOf(skill) &&
      passives.has(f.passive) &&
      !actives.has(f.result)
    );
  });
}

export function canFuse(state: RunSkillState, fusion: Fusion, cat: Catalog): boolean {
  return availableFusions(state, cat).some((f) => f.id === fusion.id);
}

/** Thay thần thông gốc bằng thần thông dung hợp ở đúng ô đó. Bị động giữ nguyên. */
export function fuse(state: RunSkillState, fusion: Fusion, cat: Catalog): RunSkillState {
  if (!canFuse(state, fusion, cat))
    throw new RangeError(`fuse: chưa đủ điều kiện cho "${fusion.id}"`);
  return {
    ...state,
    actives: state.actives.map((s) =>
      s.id === fusion.skill ? { id: fusion.result, level: 1 } : s,
    ),
  };
}

/**
 * Lựa chọn lên cấp này có đang tiến tới một công thức với thứ đã cầm không. Bị động chỉ báo lúc nhận
 * mới, vì công thức không cần nâng cấp nó.
 */
export function fusionHint(
  state: RunSkillState,
  choice: LevelUpChoice,
  cat: Catalog,
): Fusion | null {
  const has = (list: RunSkillState["actives"], id: string) => list.some((s) => s.id === id);
  return (
    cat.data.fusions.find(
      (f) =>
        !has(state.actives, f.result) &&
        ((choice.kind === "active" && choice.id === f.skill && has(state.passives, f.passive)) ||
          (choice.kind === "passive" &&
            choice.level === 1 &&
            choice.id === f.passive &&
            has(state.actives, f.skill))),
    ) ?? null
  );
}

export type ChestOutcome =
  | { readonly kind: "fused"; readonly fusion: Fusion; readonly state: RunSkillState }
  | {
      readonly kind: "upgraded";
      readonly id: string;
      readonly level: number;
      readonly state: RunSkillState;
    }
  | { readonly kind: "empty"; readonly state: RunSkillState };

/** Mở rương: ưu tiên dung hợp; không có thì nâng ngẫu nhiên một thần thông hoặc bị động chưa tối đa. */
export function openChest(rng: Rng, state: RunSkillState, cat: Catalog): ChestOutcome {
  const fusions = availableFusions(state, cat);
  if (fusions.length > 0) {
    const fusion = rng.pick(fusions);
    return { kind: "fused", fusion, state: fuse(state, fusion, cat) };
  }
  const upgradable = [
    ...state.actives
      .filter((s) => {
        const d = cat.actives.get(s.id);
        return d !== undefined && s.level < maxLevelOf(d);
      })
      .map((s) => ({ kind: "active" as const, ...s })),
    ...state.passives
      .filter((s) => {
        const d = cat.passives.get(s.id);
        return d !== undefined && s.level < maxLevelOf(d);
      })
      .map((s) => ({ kind: "passive" as const, ...s })),
  ];
  if (upgradable.length === 0) return { kind: "empty", state };
  const pick = rng.pick(upgradable);
  const level = pick.level + 1;
  const up = (list: RunSkillState["actives"]) =>
    list.map((s) => (s.id === pick.id ? { id: s.id, level } : s));
  const next =
    pick.kind === "active"
      ? { ...state, actives: up(state.actives) }
      : { ...state, passives: up(state.passives) };
  return { kind: "upgraded", id: pick.id, level, state: next };
}
