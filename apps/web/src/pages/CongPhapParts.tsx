import {
  type breakResources,
  type ElementId,
  GAME_DATA,
  type QualityId,
  type Technique,
  TECHNIQUE_BREAKS,
  TECHNIQUE_GRADES,
  TECHNIQUE_PATHS,
  TECHNIQUE_RULES,
  techniqueBreakCheck,
  type TechniquePath,
  techniquePath,
  techniqueSwitchCost,
  techniqueTitle,
  techniqueLayerCost,
  techniqueMasteryFor,
  techniqueStage,
  type TechniqueView,
  combatElement,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import {
  type Book,
  diffLine,
  effectLines,
  gradeRank,
  kindLabel,
  layerText,
  pathText,
  qualityOf,
  shortEffect,
  skillOf,
  techniqueDef,
} from "./cong-phap-text.ts";

const vn = (n: number) => n.toLocaleString("vi-VN");

/** Hình quyển trong khung màu phẩm. */
export function BookFrame({
  id,
  quality,
  zoom = 1,
}: {
  id: string;
  quality: QualityId;
  zoom?: 1 | 2;
}) {
  return (
    <span
      className={`px-frame relative grid shrink-0 place-items-center bg-panel-2 ${
        zoom === 2 ? "size-[72px]" : "size-10"
      }`}
      style={{ ["--px-c" as string]: qualityOf(quality)?.color }}
    >
      <TechniqueIcon technique={id} zoom={zoom} />
      <Shine quality={quality} seed={id} />
    </span>
  );
}

/** Sức vốn có của quyển: bốn vạch, khác hẳn màu phẩm để không lẫn hai thứ. */
export function Strength({ t, label = false }: { t: Technique; label?: boolean }) {
  const rank = gradeRank(t);
  const name = TECHNIQUE_GRADES[rank - 1]?.name;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span role="img" aria-label={`Sức mạnh: ${name}`} className="inline-flex items-end gap-0.5">
        {TECHNIQUE_GRADES.map((g, i) => (
          <span
            key={g.id}
            className={`w-1 ${i < rank ? "bg-gold" : "bg-line"}`}
            style={{ height: 6 + i * 3 }}
          />
        ))}
      </span>
      {label ? <span className="text-text">{name}</span> : null}
    </span>
  );
}

const sameElement = (t: Technique, root: readonly ElementId[]) => root.includes(t.element);

/** Một quyển trong danh sách chọn: tên, làm gì, và nút làm luôn việc đó. */
export function BookRow({
  book,
  spiritRoot,
  tag,
  action,
  onOpen,
}: {
  book: Book;
  spiritRoot: readonly ElementId[];
  tag?: string | undefined;
  action?: ReactNode;
  onOpen?: () => void;
}) {
  const { t, view, known, scroll } = book;
  const fit = sameElement(t, spiritRoot)
    ? `Hợp linh căn +${Math.round(TECHNIQUE_RULES.sameElementBonus * 100)}%`
    : "";
  const up = known && scroll ? `Có bản ${qualityOf(scroll)?.name}` : "";
  const body = (
    <>
      <BookFrame id={t.id} quality={view.quality} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-lg leading-none">{t.name}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-base leading-tight">
          <ElementTag id={combatElement(t)} />
          <Strength t={t} />
          <span className="text-muted">
            {known ? layerText(view) : "chưa học"}
            {tag ? ` · ${tag}` : ""}
          </span>
        </span>
        <span className="text-base leading-tight text-muted">{shortEffect(view, spiritRoot)}</span>
        {fit || up ? (
          <span className="text-base leading-tight text-jade">
            {[up, fit].filter(Boolean).join(" · ")}
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <div className="px-frame flex items-center gap-2 bg-panel-2 p-2">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-start gap-2 bg-transparent p-0 text-left text-text"
        >
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-2">{body}</div>
      )}
      {action}
    </div>
  );
}

/** Quyển chưa có: chỉ để biết nó làm gì mà đi tìm. */
export function UnknownRow({ id, spiritRoot }: { id: string; spiritRoot: readonly ElementId[] }) {
  const t = techniqueDef(id);
  if (!t) return null;
  const view: TechniqueView = {
    techniqueId: id,
    quality: "pham",
    layer: 1,
    mastery: 0,
    rank: 0,
    path: null,
  };
  return (
    <div className="flex items-start gap-2">
      <span className="opacity-60">
        <TechniqueIcon technique={id} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-base leading-tight">
        <span className="text-lg leading-none">{t.name}</span>
        <span className="flex flex-wrap items-center gap-x-2">
          <ElementTag id={combatElement(t)} />
          <Strength t={t} />
          <span className="text-muted">{kindLabel(t.kind)}</span>
        </span>
        <span className="text-muted">{shortEffect(view, spiritRoot)}</span>
      </div>
    </div>
  );
}

/** Thứ đang có để trả cho lên tầng và đột phá. */
export type Have = ReturnType<typeof breakResources>;

export interface TechniqueActs {
  readonly upgrade: () => void;
  readonly breakUp: (path: PathId) => void;
  readonly switchPath: (path: PathId) => void;
}
type PathId = TechniquePath["id"];

/** Một điều kiện đột phá: đủ thì xanh, thiếu thì nói đang có bao nhiêu. */
function Need({ ok, children, now }: { ok: boolean; children: ReactNode; now: string }) {
  return (
    <li className="flex items-baseline justify-between gap-2 leading-tight">
      <span className={ok ? "text-jade" : "text-text"}>
        <span aria-hidden="true">{ok ? "✓" : "○"}</span>{" "}
        <span className="sr-only">{ok ? "Đã đủ:" : "Chưa đủ:"}</span>
        {children}
      </span>
      {ok ? null : <span className="shrink-0 text-base text-muted">{now}</span>}
    </li>
  );
}

/** Ở tầng 9: thanh thuần thục của bậc này, điều kiện, chọn nhánh rồi đột phá. */
function BreakPanel({
  t,
  d,
  spiritRoot,
  have,
  busy,
  acts,
}: {
  t: TechniqueView;
  d: Technique;
  spiritRoot: readonly ElementId[];
  have: Have;
  busy: boolean;
  acts: TechniqueActs;
}) {
  const [pick, setPick] = useState<PathId | null>(null);
  const check = techniqueBreakCheck(t, have);
  const { next, need } = check;
  const mine = techniquePath(d.kind, t.path);
  const other = TECHNIQUE_PATHS[d.kind].find((p) => p.id !== t.path);
  const cost = techniqueSwitchCost(t.rank);
  const path = t.path ?? pick;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 leading-none">
          <span className="text-gold">
            Tầng {t.layer} · {techniqueTitle(t)}
          </span>
          <span className="shrink-0 text-base text-muted">
            {next ? `${vn(Math.min(t.mastery, need))}/${vn(need)}` : "cực hạn"}
          </span>
        </div>
        <ProgressBar value={next ? Math.min(1, t.mastery / need) : 1} label="Thuần thục" />
      </div>

      {next ? (
        <section aria-label={`Đột phá ${next.name}`} className="flex flex-col gap-2">
          <h3 className="m-0 text-xl leading-none text-gold">Đột phá {next.name}</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            <Need ok={check.mastery} now={`${Math.floor((t.mastery / need) * 100)}%`}>
              Thuần thục đầy thanh, chỉ tăng khi lắp và đi trận
            </Need>
            <Need ok={check.realm} now={GAME_DATA.realms[have.realmLevel]?.name ?? ""}>
              Một tu sĩ đạt {GAME_DATA.realms[next.realmLevel]?.name}
            </Need>
            <Need ok={check.insight} now={`có ${vn(have.insight)}`}>
              {vn(next.insight)} Ngộ đạo
            </Need>
            <Need ok={check.stones} now={`có ${vn(have.stones)}`}>
              {vn(next.stones)} linh thạch
            </Need>
          </ul>
          {mine ? (
            <p className="m-0 leading-tight">
              {t.rank + 1 === 2 ? `${mine.name} mạnh thêm: ${pathText(d, mine, 2)}.` : null}
              {t.rank + 1 === TECHNIQUE_BREAKS.length
                ? `Lần này mở: ${effectLines({ ...t, rank: t.rank + 1 }, spiritRoot).at(-1)}.`
                : null}
            </p>
          ) : (
            <div role="group" aria-label="Chọn nhánh" className="grid grid-cols-2 gap-1.5">
              {TECHNIQUE_PATHS[d.kind].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={pick === p.id}
                  onClick={() => setPick(p.id)}
                  className={`px-frame flex min-h-16 flex-col gap-1 p-2 text-left leading-tight ${
                    pick === p.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
                  }`}
                >
                  <span className="text-lg leading-none text-gold">{p.name}</span>
                  <span className="text-base leading-tight">{p.desc}</span>
                  <span className="text-base leading-tight text-jade">{pathText(d, p, 1)}</span>
                </button>
              ))}
            </div>
          )}
          <Button
            variant="gold"
            disabled={busy || !check.ok || !path}
            onClick={() => path && acts.breakUp(path)}
          >
            {check.ok && !path ? "Chọn một nhánh ở trên" : `Đột phá ${next.name}`}
          </Button>
        </section>
      ) : null}

      {mine && other ? (
        <div className="flex flex-col gap-1.5">
          <p className="m-0 text-base leading-tight text-muted">
            Đang theo nhánh <span className="text-gold">{mine.name}</span>. Nhánh {other.name}:{" "}
            {pathText(d, other, t.rank)}.
          </p>
          <Button
            disabled={busy || have.stones < cost}
            onClick={() => acts.switchPath(other.id)}
            className="leading-tight"
          >
            Đổi sang {other.name} · {vn(cost)} linh thạch
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Chi tiết một quyển: làm gì, đang mạnh tới đâu, lên tầng thì được thêm gì và tốn bao nhiêu. */
export function TechniqueInfo({
  t,
  named = false,
  spiritRoot,
  have,
  busy,
  acts,
}: {
  t: TechniqueView;
  /** Ghi tên quyển, khi tiêu đề bảng là tên ô. */
  named?: boolean;
  spiritRoot: readonly ElementId[];
  have: Have;
  busy: boolean;
  /** Bỏ trống khi chưa học. */
  acts?: TechniqueActs | undefined;
}) {
  const d = techniqueDef(t.techniqueId);
  if (!d) return null;
  const skill = skillOf(d);
  const q = qualityOf(t.quality);
  const max = t.layer >= TECHNIQUE_RULES.maxLayer;
  const need = max ? 0 : techniqueMasteryFor(t.layer, t.quality);
  const cost = max ? 0 : techniqueLayerCost(t.layer, t.quality, t.mastery);
  const now = effectLines(t, spiritRoot);
  const next = max || !acts ? [] : effectLines({ ...t, layer: t.layer + 1 }, spiritRoot);
  const { insight } = have;
  const rank = techniqueStage(t.layer).rank;
  const nextStage = TECHNIQUE_RULES.stages[rank];
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <BookFrame id={d.id} quality={t.quality} zoom={2} />
        <div className="flex min-w-0 flex-col gap-1 leading-tight">
          {named ? <span className="text-xl leading-none">{d.name}</span> : null}
          <span className="flex flex-wrap items-center gap-x-3">
            <ElementTag id={combatElement(d)} />
            {d.aspect ? (
              <span className="text-muted">
                gốc <ElementTag id={d.element} />
              </span>
            ) : null}
            <span style={{ color: q?.color }}>{q?.name}</span>
          </span>
          <span className="flex items-center gap-2 text-muted">
            Sức mạnh <Strength t={d} label />
          </span>
          {sameElement(d, spiritRoot) ? (
            <span className="text-base text-jade">
              Hợp linh căn, mạnh thêm {Math.round(TECHNIQUE_RULES.sameElementBonus * 100)}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="px-frame flex flex-col gap-1.5 bg-panel-2 p-2 leading-tight">
        <p className="m-0">{skill ? skill.desc : d.desc}</p>
        {skill ? (
          <p className="m-0 text-base text-muted">
            Làm chiêu chính thì vào trận có sẵn ở cấp {rank}
            {nextStage ? `, từ tầng ${nextStage.fromLayer} là cấp ${rank + 1}` : ""}.
          </p>
        ) : null}
        {now.map((l, i) => (
          <p key={l} className="m-0">
            {diffLine(l, next[i]).map((p, j) => (
              <span key={j}>
                {p.text}
                {p.to ? <span className="text-jade"> → {p.to}</span> : null}
              </span>
            ))}
          </p>
        ))}
        {next.length > 0 ? (
          <p className="m-0 text-base text-jade">Số xanh là khi lên tầng {t.layer + 1}.</p>
        ) : null}
      </div>

      {acts && max ? (
        <BreakPanel t={t} d={d} spiritRoot={spiritRoot} have={have} busy={busy} acts={acts} />
      ) : null}
      {acts && !max ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between leading-none">
            <span className="text-gold">
              Tầng {t.layer}/{TECHNIQUE_RULES.maxLayer}
            </span>
            <span className="text-base text-muted">
              thuần thục {vn(t.mastery)}/{vn(need)}
            </span>
          </div>
          <ProgressBar value={t.mastery / need} label="Thuần thục" />
          <p className="m-0 text-base text-muted">
            Lắp rồi đi trận thì tự đầy. Không muốn chờ thì dùng Ngộ đạo.
          </p>
          <Button variant="gold" disabled={busy || insight < cost} onClick={acts.upgrade}>
            <span className="inline-flex items-center gap-1.5">
              Lên tầng {t.layer + 1} · <SmallIcon icon="ngo-dao" /> {vn(cost)}
              {insight < cost ? ` (có ${vn(insight)})` : ""}
            </span>
          </Button>
        </div>
      ) : null}
    </section>
  );
}
