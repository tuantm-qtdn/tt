import {
  combatElement,
  elementInfo,
  type CharacterRow,
  ELEMENTS,
  type EquippedTechnique,
  type ElementId,
  GAME_DATA,
  type GearStat,
  QUALITIES,
  type QualityId,
  type ResolvedSecret,
  type SkillBoost,
  TECHNIQUE_BREAKS,
  type TechniquePath,
  techniqueUltimate,
  scrollTechnique,
  type Technique,
  TECHNIQUE_GRADES,
  TECHNIQUE_RULES,
  techniqueBreakCheck,
  techniqueEffects,
  techniqueLayerCost,
  type TechniqueKind,
  techniqueMultiplier,
  type TechniqueView,
  wornTechniques,
} from "@tt/shared";
import type { Player } from "../api/game.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";
import { procText } from "./proc-text.ts";

/** Màu khung riêng của bí tịch vô cùng hiếm theo hệ; quyển thường thì không có. */
export const rareColor = (id: string): string | undefined => {
  const t = techniqueDef(id);
  return t?.rare ? elementInfo(combatElement(t))?.color : undefined;
};

export const techniqueDef = (id: string) => GAME_DATA.techniques.find((t) => t.id === id);
export const qualityOf = (id: QualityId) => QUALITIES.find((q) => q.id === id);
const tier = (id: QualityId) => qualityOf(id)?.tier ?? 0;
export const elementName = (e: string) => ELEMENTS.find((x) => x.id === e)?.name ?? e;
export const skillOf = (t: Technique | undefined) =>
  GAME_DATA.activeSkills.find((s) => s.id === t?.skill);
/** Sức vốn có của quyển, 1 tới 4. */
export const gradeRank = (t: Technique) => TECHNIQUE_GRADES.findIndex((g) => g.id === t.grade) + 1;
const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("vi-VN");

function secretText(s: ResolvedSecret): string {
  switch (s.kind) {
    case "lowHpMight":
      return `Máu dưới ${Math.round(s.below * 100)}%: sát thương +${num(s.value)}%`;
    case "healPerKills":
      return `Mỗi ${s.every} yêu thú diệt được: hồi ${num(s.value)} sinh lực`;
    case "revive":
      return `Hồi sinh một lần với ${num(s.hpPct)}% sinh lực`;
    case "passive": {
      const p = GAME_DATA.passiveSkills.find((x) => x.id === s.passive);
      return `Vào trận đã có ${p?.name ?? s.passive} cấp ${s.level}`;
    }
  }
}

/** Các dòng hiệu ứng ở một tầng, đã tính phẩm và cùng hệ linh căn. */
export function effectLines(t: EquippedTechnique, spiritRoot: readonly ElementId[]): string[] {
  const e = techniqueEffects([t], spiritRoot, GAME_DATA);
  const lines: string[] = [];
  if (e.expPct) lines.push(`Tu vi sau trận +${num(e.expPct)}%`);
  for (const [el, v] of Object.entries(e.elementDamage))
    lines.push(`Thần thông hệ ${elementName(el)} +${num(v)}% sát thương`);
  for (const [k, v] of Object.entries(e.stats) as [GearStat, number][]) lines.push(fmtStat(k, v));
  if (e.favoredElement)
    lines.push(`Lên cấp dễ gặp thần thông hệ ${elementName(e.favoredElement)} hơn`);
  for (const s of e.secrets) lines.push(secretText(s));
  for (const b of e.skillBoosts) lines.push(...boostText(b));
  const def = techniqueDef(t.techniqueId);
  const own = def?.proc ? 1 : 0;
  e.procs.forEach((p, i) =>
    lines.push(
      i >= own && def ? `Tuyệt kỹ ${techniqueUltimate(def).name}. ${procText(p)}` : procText(p),
    ),
  );
  return lines;
}

/** Nhánh đột phá đổi chiêu của quyển ra sao. */
const boostText = (b: SkillBoost): string[] =>
  [
    b.areaPct ? `Chiêu này rộng thêm ${num(b.areaPct)}%` : "",
    b.amount ? `Chiêu này thêm ${b.amount} mục tiêu` : "",
    b.damagePct ? `Chiêu này +${num(b.damagePct)}% sát thương` : "",
    b.bossPct ? `Chiêu này +${num(b.bossPct)}% sát thương lên tinh anh, boss` : "",
  ].filter(Boolean);

/** Một nhánh cho thêm gì ở lần đột phá thứ `rank`, viết gọn một dòng. */
export function pathText(t: Technique, path: TechniquePath, rank: number): string {
  const at = (v: readonly [number, number]) => v[rank > 1 ? 1 : 0];
  const lines = Object.entries(path.stats ?? {}).map(([k, v]) => fmtStat(k as GearStat, at(v)));
  if (path.expPct) lines.push(`Tu vi sau trận +${num(at(path.expPct))}%`);
  const boost = techniqueEffects(
    [{ techniqueId: t.id, quality: "pham", layer: TECHNIQUE_RULES.maxLayer, rank, path: path.id }],
    [],
    GAME_DATA,
  ).skillBoosts[0];
  if (boost) lines.push(...boostText(boost).map((l) => l.replace("Chiêu này ", "")));
  return lines.join(", ");
}

/** Tầng ghi ở chỗ hẹp: sau đột phá thì danh hiệu mới nói lên sức của quyển. */
export const layerText = (t: { layer: number; rank: number }): string => {
  const broke = TECHNIQUE_BREAKS[t.rank - 1];
  return broke ? broke.name : `tầng ${t.layer}`;
};

/** Một câu trả lời "quyển này làm gì": Công kích thì tả chiêu, loại khác thì ghi số. */
export function shortEffect(t: TechniqueView, spiritRoot: readonly ElementId[]): string {
  return (
    skillOf(techniqueDef(t.techniqueId))?.desc ??
    effectLines(t, spiritRoot)
      .filter((l) => !l.startsWith("Lên cấp dễ gặp"))
      .slice(0, 2)
      .join(" · ")
  );
}

export interface DiffPart {
  readonly text: string;
  /** Số này đổi thành gì ở tầng sau. */
  readonly to?: string;
}

/** Ghép dòng tầng này với dòng tầng sau thành một dòng, chỉ đánh dấu con số thay đổi. */
export function diffLine(now: string, next: string | undefined): DiffPart[] {
  const split = (s: string) => s.split(/(\d[\d.,]*%?)/);
  const a = split(now);
  const b = next === undefined ? a : split(next);
  if (a.length !== b.length) return [{ text: now }];
  return a.flatMap((text, i) => {
    const to = b[i];
    return text === "" ? [] : [to !== undefined && to !== text ? { text, to } : { text }];
  });
}

/** Tên loại trên màn này; Công kích gọi là Chiêu cho khớp với tên ô. */
export const kindLabel = (k: TechniqueKind): string =>
  k === "cong-kich" ? "Chiêu" : NOTES[k].name;

/** Tám ô của một tu sĩ. Ô Công kích đầu là chiêu chính (chủ tu), hai ô sau là chiêu phụ. */
export interface Slot {
  readonly id: string;
  readonly kind: TechniqueKind;
  readonly name: string;
  /** Ô này để làm gì, nói bằng lời thường. */
  readonly note: string;
  readonly main: boolean;
  readonly worn: TechniqueView | null;
}

const NOTES: Record<Exclude<TechniqueKind, "cong-kich">, { name: string; note: string }> = {
  "tam-phap": { name: "Tâm pháp", note: "Thêm tu vi sau mỗi trận" },
  "than-phap": { name: "Thân pháp", note: "Chạy nhanh, né đòn" },
  "ho-the": { name: "Hộ thể", note: "Trâu hơn, đỡ đòn" },
  "bi-thuat": { name: "Bí thuật", note: "Tự kích hoạt khi đánh" },
};

export function slotsOf(player: Player, me: CharacterRow): Slot[] {
  const worn = wornTechniques(player.techniques, me.techniques);
  const kinds: TechniqueKind[] = ["cong-kich", "tam-phap", "than-phap", "ho-the", "bi-thuat"];
  return kinds.flatMap((kind) => {
    const mine = worn.filter((x) => techniqueDef(x.techniqueId)?.kind === kind);
    return Array.from({ length: TECHNIQUE_RULES.slots[kind] }, (_, i): Slot => {
      const main = kind === "cong-kich" && i === 0;
      const text =
        kind !== "cong-kich"
          ? NOTES[kind]
          : main
            ? { name: "Chiêu chính", note: "Có sẵn ngay từ đầu trận" }
            : { name: "Chiêu phụ", note: "Dễ gặp khi lên cấp, mỗi trận nhận một" };
      return { id: `${kind}-${i}`, kind, main, worn: mine[i] ?? null, ...text };
    });
  });
}

/** Một quyển người chơi đang có: đã học, hoặc bí tịch còn trong kho. */
export interface Book {
  readonly t: Technique;
  /** Đã học thì là tầng, phẩm thật; chưa học thì là mức sẽ có sau khi học. */
  readonly view: TechniqueView;
  /** Bí tịch dùng được: học mới, hoặc nâng phẩm cho quyển đã học. */
  readonly scroll: QualityId | null;
  readonly known: boolean;
}

/** Gộp quyển đã học với bí tịch trong kho, quyển mạnh đứng trước. */
export function booksOf(player: Player, spiritRoot: readonly ElementId[]) {
  let scrolls = 0;
  const best = new Map<string, QualityId>();
  for (const s of player.stacks) {
    const id = scrollTechnique(s.code);
    if (!id || s.qty <= 0 || !techniqueDef(id)) continue;
    scrolls += s.qty;
    const had = best.get(id) ?? player.techniques.find((t) => t.techniqueId === id)?.quality;
    if (!had || tier(had) < tier(s.quality)) best.set(id, s.quality);
  }
  const books: Book[] = GAME_DATA.techniques.flatMap((t): Book[] => {
    const view = player.techniques.find((x) => x.techniqueId === t.id);
    const scroll = best.get(t.id) ?? null;
    if (view) return [{ t, view, scroll, known: true }];
    if (!scroll) return [];
    return [
      {
        t,
        view: { techniqueId: t.id, quality: scroll, layer: 1, mastery: 0, rank: 0, path: null },
        scroll,
        known: false,
      },
    ];
  });
  const power = (b: Book) =>
    techniqueMultiplier(
      b.view.layer,
      b.view.quality,
      spiritRoot.includes(b.t.element),
      b.view.rank,
    );
  books.sort((a, b) => gradeRank(b.t) - gradeRank(a.t) || power(b) - power(a));
  return { books, /** Bí tịch trùng, học không thêm gì. */ spare: scrolls - best.size };
}

/** Đủ Ngộ đạo để lên một tầng, hoặc đủ mọi điều kiện đột phá. */
export const canAdvance = (
  t: TechniqueView,
  have: { realmLevel: number; insight: number; stones: number },
): boolean =>
  t.layer < TECHNIQUE_RULES.maxLayer
    ? techniqueLayerCost(t.layer, t.quality, t.mastery) <= have.insight
    : techniqueBreakCheck(t, have).ok;
