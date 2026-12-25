import type { GameData } from "../data/index.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type {
  AspectId,
  ElementId,
  GearStat,
  ProcAct,
  SecretEffect,
  TechniqueProc,
  Technique,
  TechniqueKind,
} from "../data/schema.ts";
import {
  ATTACK_ULTIMATES,
  PASSIVE_ULTIMATES,
  TECHNIQUE_BREAK_RULES,
  TECHNIQUE_BREAKS,
  TECHNIQUE_PATHS,
  type TechniquePath,
  type TechniqueUltimate,
  WIDE_AMOUNT,
  WIDE_BY_AMOUNT,
} from "../data/technique-breaks.ts";
import { TECHNIQUE_RULES } from "../data/techniques.ts";

/** Một công pháp đã học và đang lắp. */
export interface EquippedTechnique {
  readonly techniqueId: string;
  readonly quality: QualityId;
  /** Tầng 1..9. */
  readonly layer: number;
  /** Số lần đã đột phá sau tầng 9, bỏ trống là 0. */
  readonly rank?: number;
  /** Nhánh chọn ở lần đột phá đầu. */
  readonly path?: TechniquePath["id"] | null;
}

/** Nhánh đột phá đổi một thần thông của công pháp công kích. */
export interface SkillBoost {
  readonly id: string;
  readonly areaPct: number;
  readonly amount: number;
  readonly damagePct: number;
  /** % sát thương thêm lên tinh anh và boss. */
  readonly bossPct: number;
}

/** Bí thuật đã nhân tầng, phẩm, cùng hệ; `passive` mang cấp bị động lúc vào trận. */
export type ResolvedSecret =
  | Exclude<SecretEffect, { kind: "passive" }>
  | { readonly kind: "passive"; readonly passive: string; readonly level: number };

/** Proc đã nhân theo phẩm và tầng. */
export type ResolvedProc = TechniqueProc & {
  readonly techniqueId: string;
  readonly element: ElementId;
  readonly aspect?: AspectId | undefined;
};

export interface TechniqueEffects {
  readonly stats: Partial<Record<GearStat, number>>;
  /** % tu vi nhận sau trận. */
  readonly expPct: number;
  /** % sát thương cho thần thông theo hệ. */
  readonly elementDamage: Partial<Record<ElementId, number>>;
  /** Thần thông của công pháp chủ tu, có sẵn từ đầu trận. */
  readonly startSkills: readonly { readonly id: string; readonly level: number }[];
  /** Hệ của tâm pháp: thần thông hệ này dễ gặp hơn khi lên cấp. */
  readonly favoredElement: ElementId | null;
  /** Thần thông của công pháp phụ tu, vào bảng lên cấp. */
  readonly poolSkills: readonly string[];
  readonly secrets: readonly ResolvedSecret[];
  readonly procs: readonly ResolvedProc[];
  readonly skillBoosts: readonly SkillBoost[];
}

/** Bí tịch nằm trong kho chồng (stacks) với mã `bi-tich-<mã công pháp>`. */
export const SCROLL_PREFIX = "bi-tich-";
export const scrollCode = (techniqueId: string): string => `${SCROLL_PREFIX}${techniqueId}`;
export const scrollTechnique = (code: string): string | null =>
  code.startsWith(SCROLL_PREFIX) ? code.slice(SCROLL_PREFIX.length) : null;

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 1;

/**
 * Điểm thành thục để lên từ `layer` lên `layer + 1`; ở tầng 9 là để đột phá lần kế, 0 khi đã đột phá
 * hết.
 */
export function techniqueMasteryFor(layer: number, quality: QualityId, rank = 0): number {
  const { base, growth, perTier } = TECHNIQUE_RULES.mastery;
  const mult = layer < TECHNIQUE_RULES.maxLayer ? 1 : (TECHNIQUE_BREAKS[rank]?.masteryMult ?? 0);
  return Math.round(base * growth ** (layer - 1) * (1 + perTier * (tierOf(quality) - 1)) * mult);
}

/** Ngộ đạo để bù phần thành thục còn thiếu của tầng này. */
export const techniqueLayerCost = (layer: number, quality: QualityId, mastery = 0): number =>
  Math.max(
    1,
    Math.ceil((techniqueMasteryFor(layer, quality) - mastery) / TECHNIQUE_RULES.mastery.perInsight),
  );

/** Điểm thành thục mỗi công pháp đang lắp nhận sau một trận. */
export const techniqueMasteryGain = (playSec: number, victory: boolean): number =>
  Math.floor((playSec / 60) * TECHNIQUE_RULES.mastery.perMinute) +
  (victory ? TECHNIQUE_RULES.mastery.victory : 0);

/** Cộng điểm, đủ thì lên tầng (có thể nhiều tầng). Ở tầng 9 thì đầy thanh là dừng, chờ đột phá. */
export function gainTechniqueMastery<
  T extends { layer: number; mastery: number; quality: QualityId; rank?: number },
>(t: T, gain: number): T {
  let { layer } = t;
  let mastery = t.mastery + gain;
  while (layer < TECHNIQUE_RULES.maxLayer && mastery >= techniqueMasteryFor(layer, t.quality)) {
    mastery -= techniqueMasteryFor(layer, t.quality);
    layer++;
  }
  if (layer >= TECHNIQUE_RULES.maxLayer)
    mastery = Math.min(mastery, techniqueMasteryFor(layer, t.quality, t.rank));
  return { ...t, layer, mastery };
}

export interface BreakCheck {
  /** Lần đột phá kế tiếp, null khi chưa tới tầng 9 hoặc đã đột phá hết. */
  readonly next: (typeof TECHNIQUE_BREAKS)[number] | null;
  readonly need: number;
  readonly mastery: boolean;
  readonly realm: boolean;
  readonly insight: boolean;
  readonly stones: boolean;
  readonly ok: boolean;
}

/** Xét từng điều kiện đột phá. `have.realmLevel` là cảnh giới của tu sĩ cao nhất đã mở. */
export function techniqueBreakCheck(
  t: { layer: number; quality: QualityId; mastery: number; rank?: number },
  have: { realmLevel: number; insight: number; stones: number },
): BreakCheck {
  const next = t.layer >= TECHNIQUE_RULES.maxLayer ? (TECHNIQUE_BREAKS[t.rank ?? 0] ?? null) : null;
  if (!next)
    return {
      next,
      need: 0,
      mastery: false,
      realm: false,
      insight: false,
      stones: false,
      ok: false,
    };
  const need = techniqueMasteryFor(t.layer, t.quality, t.rank);
  const c = {
    mastery: t.mastery >= need,
    realm: have.realmLevel >= next.realmLevel,
    insight: have.insight >= next.insight,
    stones: have.stones >= next.stones,
  };
  return { next, need, ...c, ok: c.mastery && c.realm && c.insight && c.stones };
}

/** Linh thạch để đổi sang nhánh kia. */
export const techniqueSwitchCost = (rank: number): number =>
  TECHNIQUE_BREAK_RULES.switchStones * rank;

/** Tên cảnh giới của quyển: Nhập môn tới Viên mãn, sau đột phá là "Viên mãn · Nhập Vi". */
export function techniqueTitle(t: { layer: number; rank?: number }): string {
  const name = techniqueStage(t.layer).name;
  const broke = TECHNIQUE_BREAKS[(t.rank ?? 0) - 1];
  return broke ? `${name} · ${broke.name}` : name;
}

export const techniquePath = (
  kind: TechniqueKind,
  path: TechniquePath["id"] | null | undefined,
): TechniquePath | null => TECHNIQUE_PATHS[kind].find((p) => p.id === path) ?? null;

export const techniqueUltimate = (t: Pick<Technique, "kind" | "element">): TechniqueUltimate =>
  t.kind === "cong-kich" ? ATTACK_ULTIMATES[t.element] : PASSIVE_ULTIMATES[t.kind];

/** Mốc thành thục của tầng: số thứ tự 1..4 và tên. */
export function techniqueStage(layer: number): { readonly rank: number; readonly name: string } {
  const rank = TECHNIQUE_RULES.stages.filter((s) => layer >= s.fromLayer).length;
  return { rank, name: TECHNIQUE_RULES.stages[rank - 1]?.name ?? "" };
}

/** Công pháp tu sĩ đang lắp, theo thứ tự lắp: công kích đứng đầu là chủ tu. */
export const wornTechniques = <T extends { techniqueId: string }>(
  learned: readonly T[],
  ids: readonly string[],
): T[] =>
  ids.flatMap((id) => {
    const t = learned.find((x) => x.techniqueId === id);
    return t ? [t] : [];
  });

/** Hệ số hiệu quả: phẩm × (1 + 12% mỗi tầng trên 1 + 10% mỗi lần đột phá) × (1.2 nếu cùng hệ linh căn). */
export function techniqueMultiplier(
  layer: number,
  quality: QualityId,
  sameElement: boolean,
  rank = 0,
): number {
  const q = QUALITIES.find((x) => x.id === quality);
  if (!q) throw new RangeError(`không có phẩm "${quality}"`);
  if (layer < 1 || layer > TECHNIQUE_RULES.maxLayer)
    throw new RangeError(`tầng ${layer} không hợp lệ`);
  return (
    q.statMultiplier *
    (1 + TECHNIQUE_RULES.layerBonus * (layer - 1) + TECHNIQUE_BREAK_RULES.bonus * rank) *
    (sameElement ? 1 + TECHNIQUE_RULES.sameElementBonus : 1)
  );
}

/** Mỗi loại lắp tối đa bao nhiêu ô. Trả lỗi đầu tiên tìm thấy, null là hợp lệ. */
export function checkTechniqueSlots(
  equipped: readonly { kind: TechniqueKind; techniqueId: string }[],
): string | null {
  const count: Partial<Record<TechniqueKind, number>> = {};
  const seen = new Set<string>();
  for (const e of equipped) {
    if (seen.has(e.techniqueId)) return `công pháp "${e.techniqueId}" lắp hai lần`;
    seen.add(e.techniqueId);
    count[e.kind] = (count[e.kind] ?? 0) + 1;
    if ((count[e.kind] ?? 0) > TECHNIQUE_RULES.slots[e.kind])
      return `${e.kind} chỉ có ${TECHNIQUE_RULES.slots[e.kind]} ô`;
  }
  return null;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function resolveSecret(s: SecretEffect, mult: number, layer: number): ResolvedSecret {
  switch (s.kind) {
    case "lowHpMight":
      return { ...s, value: r2(s.value * mult) };
    case "healPerKills":
      return { ...s, value: r2(s.value * mult) };
    case "revive":
      return { ...s, hpPct: Math.min(100, r2(s.hpPct * mult)) };
    case "passive":
      return {
        kind: "passive",
        passive: s.passive,
        level: TECHNIQUE_RULES.passiveLevelByLayer[layer - 1] ?? 1,
      };
  }
}

/**
 * Phẩm và tầng nhân thẳng vào chỉ số tới 11 lần, quá tay với khiên, hồi máu và tốc độ, nên proc chỉ
 * hưởng một phần tư mức tăng đó.
 */
const PROC_SHARE = 0.25;

function resolveProc(t: Technique, proc: TechniqueProc, mult: number): ResolvedProc {
  const k = 1 + (mult - 1) * PROC_SHARE;
  const acts = proc.acts.map((a): ProcAct => {
    if ("damage" in a) return { ...a, damage: r2(a.damage * k) };
    return "pct" in a ? { ...a, pct: r2(a.pct * k) } : a;
  });
  return {
    ...proc,
    acts,
    techniqueId: t.id,
    element: t.element,
    ...(t.aspect ? { aspect: t.aspect } : {}),
  };
}

/** Tổng hiệu ứng các công pháp đang lắp (mục 1.6). Công kích đứng đầu danh sách là chủ tu. */
export function techniqueEffects(
  equipped: readonly EquippedTechnique[],
  spiritRoot: readonly ElementId[],
  data: Pick<GameData, "techniques" | "activeSkills">,
): TechniqueEffects {
  const stats: Partial<Record<GearStat, number>> = {};
  const elementDamage: Partial<Record<ElementId, number>> = {};
  const startSkills: { id: string; level: number }[] = [];
  let favoredElement: ElementId | null = null;
  const poolSkills: string[] = [];
  const secrets: ResolvedSecret[] = [];
  const procs: ResolvedProc[] = [];
  const skillBoosts: SkillBoost[] = [];
  let expPct = 0;
  for (const e of equipped) {
    const t: Technique | undefined = data.techniques.find((x) => x.id === e.techniqueId);
    // Mã lạ (công pháp đã bỏ, bản sao lưu cũ) thì bỏ qua, không làm hỏng cả bảng chỉ số.
    if (!t) continue;
    const rank = e.rank ?? 0;
    const mult = techniqueMultiplier(e.layer, e.quality, spiritRoot.includes(t.element), rank);
    for (const [k, v] of Object.entries(t.stats) as [GearStat, number][])
      stats[k] = r2((stats[k] ?? 0) + v * mult);
    if (t.expPct) expPct = r2(expPct + t.expPct * mult);
    if (t.elementDamage)
      elementDamage[t.element] = r2((elementDamage[t.element] ?? 0) + t.elementDamage * mult);
    if (t.kind === "tam-phap") favoredElement = t.element;
    if (t.skill) {
      if (startSkills.length === 0)
        startSkills.push({ id: t.skill, level: techniqueStage(e.layer).rank });
      else poolSkills.push(t.skill);
    }
    if (t.secret) secrets.push(resolveSecret(t.secret, mult, e.layer));
    if (t.proc) procs.push(resolveProc(t, t.proc, mult));
    if (rank === 0) continue;
    const path = techniquePath(t.kind, e.path);
    const at = (v: readonly [number, number] | undefined) => v?.[rank > 1 ? 1 : 0] ?? 0;
    for (const [k, v] of Object.entries(path?.stats ?? {}) as [
      GearStat,
      readonly [number, number],
    ][])
      stats[k] = r2((stats[k] ?? 0) + at(v));
    expPct = r2(expPct + at(path?.expPct));
    if (t.skill && path?.skill) {
      const kind = data.activeSkills.find((s) => s.id === t.skill)?.kind;
      const byAmount = WIDE_BY_AMOUNT.some((k) => k === kind);
      const { wide, damagePct, bossPct } = path.skill;
      skillBoosts.push({
        id: t.skill,
        areaPct: byAmount ? 0 : at(wide),
        amount: wide && byAmount ? at(WIDE_AMOUNT) : 0,
        damagePct: at(damagePct),
        bossPct: at(bossPct),
      });
    }
    if (rank >= TECHNIQUE_BREAKS.length)
      procs.push(resolveProc(t, techniqueUltimate(t).proc, mult));
  }
  return {
    stats,
    expPct,
    elementDamage,
    startSkills,
    favoredElement,
    poolSkills,
    secrets,
    procs,
    skillBoosts,
  };
}
