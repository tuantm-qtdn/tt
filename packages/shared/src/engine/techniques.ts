import type { GameData } from "../data/index.ts";
import { QUALITIES, type QualityId } from "../data/qualities.ts";
import type {
  ElementId,
  GearStat,
  ProcAct,
  SecretEffect,
  TechniqueProc,
  Technique,
  TechniqueKind,
} from "../data/schema.ts";
import { TECHNIQUE_RULES } from "../data/techniques.ts";

/** Một công pháp đã học và đang lắp. */
export interface EquippedTechnique {
  readonly techniqueId: string;
  readonly quality: QualityId;
  /** Tầng 1..9. */
  readonly layer: number;
}

/** Bí thuật đã nhân tầng, phẩm, cùng hệ; `passive` mang cấp bị động lúc vào trận. */
export type ResolvedSecret =
  | Exclude<SecretEffect, { kind: "passive" }>
  | { readonly kind: "passive"; readonly passive: string; readonly level: number };

/** Proc đã nhân theo phẩm và tầng. */
export type ResolvedProc = TechniqueProc & {
  readonly techniqueId: string;
  readonly element: ElementId;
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
}

/** Bí tịch nằm trong kho chồng (stacks) với mã `bi-tich-<mã công pháp>`. */
export const SCROLL_PREFIX = "bi-tich-";
export const scrollCode = (techniqueId: string): string => `${SCROLL_PREFIX}${techniqueId}`;
export const scrollTechnique = (code: string): string | null =>
  code.startsWith(SCROLL_PREFIX) ? code.slice(SCROLL_PREFIX.length) : null;

const tierOf = (q: QualityId): number => QUALITIES.find((x) => x.id === q)?.tier ?? 1;

/** Điểm thành thục để lên từ `layer` lên `layer + 1`. */
export function techniqueMasteryFor(layer: number, quality: QualityId): number {
  const { base, growth, perTier } = TECHNIQUE_RULES.mastery;
  return Math.round(base * growth ** (layer - 1) * (1 + perTier * (tierOf(quality) - 1)));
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

/** Cộng điểm, đủ thì lên tầng (có thể nhiều tầng). Tầng cao nhất không giữ điểm thừa. */
export function gainTechniqueMastery<
  T extends { layer: number; mastery: number; quality: QualityId },
>(t: T, gain: number): T {
  let { layer } = t;
  let mastery = t.mastery + gain;
  while (layer < TECHNIQUE_RULES.maxLayer && mastery >= techniqueMasteryFor(layer, t.quality)) {
    mastery -= techniqueMasteryFor(layer, t.quality);
    layer++;
  }
  return { ...t, layer, mastery: layer >= TECHNIQUE_RULES.maxLayer ? 0 : mastery };
}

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

/** Hệ số hiệu quả: phẩm × (1 + 12% mỗi tầng trên 1) × (1.2 nếu cùng hệ linh căn). */
export function techniqueMultiplier(
  layer: number,
  quality: QualityId,
  sameElement: boolean,
): number {
  const q = QUALITIES.find((x) => x.id === quality);
  if (!q) throw new RangeError(`không có phẩm "${quality}"`);
  if (layer < 1 || layer > TECHNIQUE_RULES.maxLayer)
    throw new RangeError(`tầng ${layer} không hợp lệ`);
  return (
    q.statMultiplier *
    (1 + TECHNIQUE_RULES.layerBonus * (layer - 1)) *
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
  return { ...proc, acts, techniqueId: t.id, element: t.element };
}

/** Tổng hiệu ứng các công pháp đang lắp (mục 1.6). Công kích đứng đầu danh sách là chủ tu. */
export function techniqueEffects(
  equipped: readonly EquippedTechnique[],
  spiritRoot: readonly ElementId[],
  data: Pick<GameData, "techniques">,
): TechniqueEffects {
  const stats: Partial<Record<GearStat, number>> = {};
  const elementDamage: Partial<Record<ElementId, number>> = {};
  const startSkills: { id: string; level: number }[] = [];
  let favoredElement: ElementId | null = null;
  const poolSkills: string[] = [];
  const secrets: ResolvedSecret[] = [];
  const procs: ResolvedProc[] = [];
  let expPct = 0;
  for (const e of equipped) {
    const t: Technique | undefined = data.techniques.find((x) => x.id === e.techniqueId);
    // Mã lạ (công pháp đã bỏ, bản sao lưu cũ) thì bỏ qua, không làm hỏng cả bảng chỉ số.
    if (!t) continue;
    const mult = techniqueMultiplier(e.layer, e.quality, spiritRoot.includes(t.element));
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
  }
  return { stats, expPct, elementDamage, startSkills, favoredElement, poolSkills, secrets, procs };
}
