import { ROOT_AWAKENING } from "../../data/spirit-roots.ts";
import { rootShare } from "../spirit-root.ts";
import type { ErrorCode } from "../../contracts/errors.ts";
import { TECHNIQUE_RULES } from "../../data/techniques.ts";
import type { Rng } from "../rng.ts";
import { type Catalog, maxLevelOf } from "./catalog.ts";
import { slotCount } from "./slots.ts";
import type { OwnedSkill, RunSkillState } from "./state.ts";

export type LevelUpChoice =
  /** level là cấp sau khi chọn; 1 nghĩa là nhận mới. */
  | { readonly kind: "active"; readonly id: string; readonly level: number }
  | { readonly kind: "passive"; readonly id: string; readonly level: number }
  /** Khi không còn gì để chọn: hồi máu hoặc nhận linh thạch. */
  | { readonly kind: "fallback"; readonly id: "hoi-phuc" | "linh-thach"; readonly level: 0 };

export type Outcome<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: ErrorCode };

const FALLBACKS: readonly LevelUpChoice[] = [
  { kind: "fallback", id: "hoi-phuc", level: 0 },
  { kind: "fallback", id: "linh-thach", level: 0 },
];

/** Mọi lựa chọn hợp lệ ở trạng thái hiện tại, theo thứ tự dữ liệu (để kết quả không phụ thuộc thứ tự Map). */
export function levelUpCandidates(state: RunSkillState, cat: Catalog): LevelUpChoice[] {
  const rules = cat.data.runRules;
  const banned = new Set(state.banished);
  const unlocked = new Set(state.unlocked ?? []);
  const ownedActive = new Map(state.actives.map((s) => [s.id, s.level]));
  const ownedPassive = new Map(state.passives.map((s) => [s.id, s.level]));
  // Đã dung hợp thì thần thông gốc không được đưa ra lại.
  const replaced = new Set(
    cat.data.fusions.filter((f) => ownedActive.has(f.result)).map((f) => f.skill),
  );
  const out: LevelUpChoice[] = [];
  const poolOpen = slotCount(state, "cong-kich", cat) < rules.maxActiveSkills;
  // Hai quyển phụ tu chung một ô: đã nhận chiêu của quyển này thì quyển kia thôi không ra nữa.
  const supportOpen = slotCount(state, "phu", cat) === 0;

  for (const s of cat.data.activeSkills) {
    if (banned.has(s.id) || s.evolved || replaced.has(s.id)) continue;
    const lv = ownedActive.get(s.id);
    if (lv === undefined) {
      const open = s.artifact
        ? unlocked.has(s.id)
        : s.technique
          ? unlocked.has(s.id) && supportOpen
          : !s.innate && poolOpen;
      if (open) out.push({ kind: "active", id: s.id, level: 1 });
    } else if (lv < maxLevelOf(s)) {
      out.push({ kind: "active", id: s.id, level: lv + 1 });
    }
  }
  for (const p of cat.data.passiveSkills) {
    if (banned.has(p.id)) continue;
    const lv = ownedPassive.get(p.id);
    if (lv === undefined) {
      if (state.passives.length < rules.maxPassiveSkills)
        out.push({ kind: "passive", id: p.id, level: 1 });
    } else if (lv < maxLevelOf(p)) {
      out.push({ kind: "passive", id: p.id, level: lv + 1 });
    }
  }
  return out;
}

export function choiceCount(state: RunSkillState, cat: Catalog): number {
  const rules = cat.data.runRules;
  return (
    rules.levelUpChoices + (state.luck >= rules.extraChoiceLuck ? 1 : 0) + (state.extraChoices ?? 0)
  );
}

/** Rút các lựa chọn cho một lần lên cấp (mục 1.8). Không bao giờ trả mảng rỗng. */
export function rollLevelUpChoices(rng: Rng, state: RunSkillState, cat: Catalog): LevelUpChoice[] {
  const candidates = levelUpCandidates(state, cat);
  if (candidates.length === 0) return [...FALLBACKS];
  const n = choiceCount(state, cat);
  const weights = candidates.map((c) => offerWeight(state, c, cat));
  if (weights.every((w) => w === 1)) return rng.shuffle(candidates).slice(0, n);
  // Rút không trùng theo trọng số: khóa u^(1/w), lấy các khóa lớn nhất.
  return candidates
    .map((c, i) => ({ c, key: rng.next() ** (1 / (weights[i] ?? 1)) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, n)
    .map((x) => x.c);
}

/** Chiêu pháp bảo chưa nhận, thần thông phụ tu, cùng hệ tâm pháp, hợp linh căn dễ gặp hơn; các phần nhân với nhau. */
function offerWeight(state: RunSkillState, c: LevelUpChoice, cat: Catalog): number {
  if (c.kind !== "active") return 1;
  const w = TECHNIQUE_RULES.offerWeight;
  const skill = cat.actives.get(c.id);
  const element = skill?.element;
  const favored = state.favoredElement != null && element === state.favoredElement;
  const root = state.spiritRoot ?? [];
  const fits = element !== undefined && root.includes(element);
  return (
    (state.unlocked?.includes(c.id)
      ? skill?.artifact && c.level === 1
        ? w.relic
        : w.support
      : 1) *
    (favored ? w.favored : 1) *
    (fits ? 1 + ROOT_AWAKENING.offerBonus * rootShare(root) : 1)
  );
}

function bump(list: readonly OwnedSkill[], id: string, level: number): OwnedSkill[] {
  return level === 1
    ? [...list, { id, level }]
    : list.map((s) => (s.id === id ? { id, level } : s));
}

/** Áp lựa chọn người chơi bấm. Lựa chọn phải nằm trong danh sách vừa rút. */
export function applyChoice(
  state: RunSkillState,
  offered: readonly LevelUpChoice[],
  choice: LevelUpChoice,
): Outcome<RunSkillState> {
  const match = offered.some(
    (c) => c.kind === choice.kind && c.id === choice.id && c.level === choice.level,
  );
  if (!match) return { ok: false, code: "CHOICE_NOT_OFFERED" };
  if (choice.kind === "active")
    return { ok: true, value: { ...state, actives: bump(state.actives, choice.id, choice.level) } };
  if (choice.kind === "passive")
    return {
      ok: true,
      value: { ...state, passives: bump(state.passives, choice.id, choice.level) },
    };
  return { ok: true, value: state };
}

/** Làm mới: tốn một lượt, rút lại toàn bộ lựa chọn. */
export function reroll(
  rng: Rng,
  state: RunSkillState,
  cat: Catalog,
): Outcome<{ state: RunSkillState; choices: LevelUpChoice[] }> {
  if (state.rerollsLeft <= 0) return { ok: false, code: "NO_REROLLS_LEFT" };
  const next = { ...state, rerollsLeft: state.rerollsLeft - 1 };
  return { ok: true, value: { state: next, choices: rollLevelUpChoices(rng, next, cat) } };
}

/** Cấm: tốn một lượt, loại hẳn id khỏi trận rồi rút lại lựa chọn. */
export function banish(
  rng: Rng,
  state: RunSkillState,
  offered: readonly LevelUpChoice[],
  id: string,
  cat: Catalog,
): Outcome<{ state: RunSkillState; choices: LevelUpChoice[] }> {
  if (state.banishesLeft <= 0) return { ok: false, code: "NO_BANISHES_LEFT" };
  if (!offered.some((c) => c.kind !== "fallback" && c.id === id))
    return { ok: false, code: "CHOICE_NOT_OFFERED" };
  const next = {
    ...state,
    banished: [...state.banished, id],
    banishesLeft: state.banishesLeft - 1,
  };
  return { ok: true, value: { state: next, choices: rollLevelUpChoices(rng, next, cat) } };
}
