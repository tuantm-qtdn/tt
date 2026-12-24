import {
  type ElementId,
  type QualityId,
  type Technique,
  TECHNIQUE_GRADES,
  TECHNIQUE_RULES,
  techniqueLayerCost,
  techniqueMasteryFor,
  techniqueStage,
  type TechniqueView,
} from "@tt/shared";
import type { ReactNode } from "react";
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
          <ElementTag id={t.element} />
          <Strength t={t} />
          <span className="text-muted">
            {known ? `tầng ${view.layer}` : "chưa học"}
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
  const view: TechniqueView = { techniqueId: id, quality: "pham", layer: 1, mastery: 0 };
  return (
    <div className="flex items-start gap-2">
      <span className="opacity-60">
        <TechniqueIcon technique={id} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-base leading-tight">
        <span className="text-lg leading-none">{t.name}</span>
        <span className="flex flex-wrap items-center gap-x-2">
          <ElementTag id={t.element} />
          <Strength t={t} />
          <span className="text-muted">{kindLabel(t.kind)}</span>
        </span>
        <span className="text-muted">{shortEffect(view, spiritRoot)}</span>
      </div>
    </div>
  );
}

/** Chi tiết một quyển: làm gì, đang mạnh tới đâu, lên tầng thì được thêm gì và tốn bao nhiêu. */
export function TechniqueInfo({
  t,
  named = false,
  spiritRoot,
  insight,
  busy,
  onUpgrade,
}: {
  t: TechniqueView;
  /** Ghi tên quyển, khi tiêu đề bảng là tên ô. */
  named?: boolean;
  spiritRoot: readonly ElementId[];
  insight: number;
  busy: boolean;
  /** Bỏ trống khi chưa học. */
  onUpgrade?: (() => void) | undefined;
}) {
  const d = techniqueDef(t.techniqueId);
  if (!d) return null;
  const skill = skillOf(d);
  const q = qualityOf(t.quality);
  const max = t.layer >= TECHNIQUE_RULES.maxLayer;
  const need = max ? 0 : techniqueMasteryFor(t.layer, t.quality);
  const cost = max ? 0 : techniqueLayerCost(t.layer, t.quality, t.mastery);
  const now = effectLines(t, spiritRoot);
  const next = max || !onUpgrade ? [] : effectLines({ ...t, layer: t.layer + 1 }, spiritRoot);
  const rank = techniqueStage(t.layer).rank;
  const nextStage = TECHNIQUE_RULES.stages[rank];
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <BookFrame id={d.id} quality={t.quality} zoom={2} />
        <div className="flex min-w-0 flex-col gap-1 leading-tight">
          {named ? <span className="text-xl leading-none">{d.name}</span> : null}
          <span className="flex flex-wrap items-center gap-x-3">
            <ElementTag id={d.element} />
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

      {onUpgrade ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between leading-none">
            <span className="text-gold">
              Tầng {t.layer}/{TECHNIQUE_RULES.maxLayer}
            </span>
            <span className="text-base text-muted">
              {max ? "cao nhất" : `thành thục ${vn(t.mastery)}/${vn(need)}`}
            </span>
          </div>
          <ProgressBar value={max ? 1 : t.mastery / need} label="Thành thục" />
          {max ? null : (
            <>
              <p className="m-0 text-base text-muted">
                Lắp rồi đi trận thì tự đầy. Không muốn chờ thì dùng Ngộ đạo.
              </p>
              <Button variant="gold" disabled={busy || insight < cost} onClick={onUpgrade}>
                <span className="inline-flex items-center gap-1.5">
                  Lên tầng {t.layer + 1} · <SmallIcon icon="ngo-dao" /> {vn(cost)}
                  {insight < cost ? ` (có ${vn(insight)})` : ""}
                </span>
              </Button>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
