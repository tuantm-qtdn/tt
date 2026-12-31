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
import { Fragment, type ReactNode } from "react";
import { ElementTag } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Price } from "../components/ui/Kit.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { TechniqueIcon } from "../components/ui/SheetIcon.tsx";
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
  rareColor,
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
  const rare = rareColor(id);
  return (
    <span
      className={`px-frame relative grid shrink-0 place-items-center bg-panel-2 ${
        zoom === 2 ? "size-[72px]" : "size-10"
      } ${rare ? "khung-hiem" : ""}`}
      style={{ ["--px-c" as string]: qualityOf(quality)?.color, ["--hiem-c" as string]: rare }}
    >
      <TechniqueIcon technique={id} zoom={zoom} />
      <Shine quality={quality} seed={id} />
    </span>
  );
}

const tone = (mix: string) => `color-mix(in srgb, currentColor ${mix})`;

/** Viên ngọc pixel 7×7, sáng từ góc trên trái: viền tối, thân, vùng sáng, đốm chói, vùng tối. */
const ORB: readonly (readonly [fill: string, path: string])[] = [
  [tone("35%, #0b0f18"), "M2 0h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z"],
  ["currentColor", "M2 1h3v1h1v3h-1v1h-3v-1h-1v-3h1z"],
  [tone("60%, #fff"), "M2 1h2v1h-1v1h-1v1h-1v-2h1z"],
  ["#fff", "M2 2h1v1h-1z"],
  [tone("62%, #0b0f18"), "M5 3h1v2h-1v1h-3v-1h2v-1h1z"],
];

/** Sức vốn có của quyển: một viên ngọc màu theo mức (xám, lam, đỏ, vàng), khác hình với khung phẩm. */
export function Strength({ t, label = false }: { t: Technique; label?: boolean }) {
  const grade = TECHNIQUE_GRADES[gradeRank(t) - 1];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <svg
        role="img"
        aria-label={`Sức mạnh: ${grade?.name}`}
        width={14}
        height={14}
        viewBox="0 0 7 7"
        shapeRendering="crispEdges"
        className="shrink-0"
        style={{ color: grade?.color }}
      >
        {ORB.map(([fill, d]) => (
          <path key={fill} fill={fill} d={d} />
        ))}
      </svg>
      {label ? <span className="text-text">{grade?.name}</span> : null}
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
        <span className="text-lg leading-none" style={{ color: qualityOf(view.quality)?.color }}>
          {t.name}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-base leading-tight">
          <ElementTag id={combatElement(t)} />
          <Strength t={t} />
          <span className="text-muted">
            {known ? layerText(view) : "chưa học"}
            {tag ? ` · ${tag}` : ""}
          </span>
        </span>
        <span className="line-clamp-2 text-base leading-tight">
          {shortEffect(view, spiritRoot)}
        </span>
        {fit || up ? (
          <span className="text-base leading-tight text-jade">
            {[up, fit].filter(Boolean).join(" · ")}
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <div className="px-frame flex shrink-0 items-center gap-2 bg-panel p-2">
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
export type PathId = TechniquePath["id"];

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

/** Bậc đã qua và bậc còn lại của một quyển. */
const BreakSteps = ({ rank }: { rank: number }) => (
  <div className="flex items-center gap-1.5">
    {TECHNIQUE_BREAKS.map((b, i) => (
      <Fragment key={b.name}>
        {i > 0 ? <span aria-hidden className="h-[3px] min-w-1 flex-1 bg-line" /> : null}
        <span
          className={`px-frame whitespace-nowrap px-2 py-1.5 text-base leading-none ${
            i < rank
              ? "bg-[#1d4a3c] text-jade [--px-c:#2f7a61]"
              : i === rank
                ? "bg-on text-gold [--px-c:var(--color-gold)]"
                : "bg-panel-2 text-muted"
          }`}
        >
          {b.name}
        </span>
      </Fragment>
    ))}
  </div>
);

/** Điều kiện đột phá, tính cả khi chưa tới tầng cuối để người chơi biết trước cần gì. */
const breakOf = (t: TechniqueView, have: Have) =>
  techniqueBreakCheck({ ...t, layer: TECHNIQUE_RULES.maxLayer }, have);

/** Thẻ Đột phá: các bậc, hai nhánh đứng cạnh nhau để so, và điều kiện. */
export function BreakView({
  t,
  spiritRoot,
  have,
  busy,
  acts,
  pick,
  onPick,
}: {
  t: TechniqueView;
  spiritRoot: readonly ElementId[];
  have: Have;
  busy: boolean;
  acts: TechniqueActs;
  pick: PathId | null;
  onPick: (p: PathId) => void;
}) {
  const d = techniqueDef(t.techniqueId);
  if (!d) return null;
  const check = breakOf(t, have);
  const { next, need } = check;
  const top = t.layer >= TECHNIQUE_RULES.maxLayer;
  const mine = techniquePath(d.kind, t.path);
  const other = TECHNIQUE_PATHS[d.kind].find((p) => p.id !== t.path);
  const cost = techniqueSwitchCost(t.rank);
  return (
    <div className="flex flex-col gap-2.5">
      <BreakSteps rank={t.rank} />
      {next ? (
        <>
          {mine ? (
            <p className="m-0 leading-tight">
              {t.rank + 1 === 2 ? `${mine.name} mạnh thêm: ${pathText(d, mine, 2)}.` : null}
              {t.rank + 1 === TECHNIQUE_BREAKS.length
                ? `Lần này mở: ${effectLines({ ...t, rank: t.rank + 1 }, spiritRoot).at(-1)}.`
                : null}
            </p>
          ) : (
            <>
              <p className="m-0 leading-none">Chọn một nhánh cho {next.name}</p>
              <div role="group" aria-label="Chọn nhánh" className="grid grid-cols-2 gap-2">
                {TECHNIQUE_PATHS[d.kind].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={pick === p.id}
                    onClick={() => onPick(p.id)}
                    className={`px-btn flex min-h-24 flex-col gap-1.5 p-2 pb-3 text-left leading-tight ${
                      pick === p.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
                    }`}
                  >
                    <span className="text-xl leading-none text-gold">{p.name}</span>
                    <span className="text-base leading-tight">{p.desc}</span>
                    <span className="text-base leading-tight text-jade">{pathText(d, p, 1)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <ul className="px-inset m-0 flex list-none flex-col gap-1 px-2.5 py-2">
            <Need ok={top} now={`đang tầng ${t.layer}`}>
              Đạt tầng {TECHNIQUE_RULES.maxLayer}
            </Need>
            <Need
              ok={top && check.mastery}
              now={top ? `${vn(t.mastery)}/${vn(need)}` : "chưa tính"}
            >
              Thuần thục đầy, chỉ tăng khi lắp và đi trận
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
        </>
      ) : (
        <p className="m-0 text-jade">{techniqueTitle(t)}, đã tới cực hạn.</p>
      )}
      {mine && other ? (
        <div className="flex flex-col gap-1.5">
          <p className="m-0 text-base leading-tight text-muted">
            Đang theo nhánh <span className="text-gold">{mine.name}</span>. Nhánh {other.name}:{" "}
            {pathText(d, other, t.rank)}.
          </p>
          <Button
            disabled={busy || have.stones < cost}
            onClick={() => acts.switchPath(other.id)}
            sub={<Price cost={{ "linh-thach": cost }} have={{ "linh-thach": have.stones }} />}
          >
            Đổi sang {other.name}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Nút Đột phá, khi chưa bấm được thì ghi điều còn thiếu. */
export function BreakButton({
  t,
  have,
  busy,
  pick,
  acts,
}: {
  t: TechniqueView;
  have: Have;
  busy: boolean;
  pick: PathId | null;
  acts: TechniqueActs;
}) {
  const check = breakOf(t, have);
  const { next } = check;
  const path = t.path ?? pick;
  if (!next)
    return (
      <Button className="min-h-14" disabled>
        Đã tới cực hạn
      </Button>
    );
  const lack =
    t.layer < TECHNIQUE_RULES.maxLayer
      ? `Cần tầng ${TECHNIQUE_RULES.maxLayer}`
      : !check.mastery
        ? "Cần đầy thuần thục"
        : !check.realm
          ? `Cần tới ${GAME_DATA.realms[next.realmLevel]?.name}`
          : !check.insight
            ? "Thiếu Ngộ đạo"
            : !check.stones
              ? "Thiếu linh thạch"
              : !path
                ? "Chọn một nhánh ở trên"
                : null;
  return (
    <Button
      variant="gold"
      className="min-h-14 px-1! text-2xl"
      disabled={busy || lack !== null}
      sub={
        lack ? undefined : <Price cost={{ "ngo-dao": next.insight, "linh-thach": next.stones }} />
      }
      onClick={() => path && acts.breakUp(path)}
    >
      {lack ?? `Đột phá ${next.name}`}
    </Button>
  );
}

/** Đầu bảng: hình quyển, phẩm, hệ, và quyển làm gì. */
export function TechniqueHead({
  t,
  spiritRoot,
}: {
  t: TechniqueView;
  spiritRoot: readonly ElementId[];
}) {
  const d = techniqueDef(t.techniqueId);
  if (!d) return null;
  const q = qualityOf(t.quality);
  return (
    <div className="flex items-center gap-3">
      <BookFrame id={d.id} quality={t.quality} zoom={2} />
      <div className="min-w-0 flex-1 leading-tight">
        <span className="flex flex-wrap items-center gap-x-2.5" style={{ color: q?.color }}>
          {q?.name} · {kindLabel(d.kind)} <Strength t={d} label />
        </span>
        <span className="flex flex-wrap items-center gap-x-2">
          <ElementTag id={combatElement(d)} />
          {d.aspect ? (
            <span className="text-muted">
              gốc <ElementTag id={d.element} />
            </span>
          ) : null}
          {sameElement(d, spiritRoot) ? (
            <span className="text-base text-jade">
              hợp linh căn +{Math.round(TECHNIQUE_RULES.sameElementBonus * 100)}%
            </span>
          ) : null}
        </span>
        <span className="block text-base leading-tight">{skillOf(d)?.desc ?? d.desc}</span>
      </div>
    </div>
  );
}

/** Thẻ Lên tầng: thanh thuần thục và từng dòng đổi ra sao. `known` là đã học. */
export function LayerView({
  t,
  spiritRoot,
  known,
}: {
  t: TechniqueView;
  spiritRoot: readonly ElementId[];
  known: boolean;
}) {
  const d = techniqueDef(t.techniqueId);
  if (!d) return null;
  const max = t.layer >= TECHNIQUE_RULES.maxLayer;
  const need = max ? techniqueBreakNeed(t) : techniqueMasteryFor(t.layer, t.quality);
  const now = effectLines(t, spiritRoot);
  const next = max || !known ? [] : effectLines({ ...t, layer: t.layer + 1 }, spiritRoot);
  const rank = techniqueStage(t.layer).rank;
  const nextStage = TECHNIQUE_RULES.stages[rank];
  return (
    <div className="flex flex-col gap-2">
      {known ? (
        <>
          <p className="m-0 flex items-baseline justify-between leading-none">
            <span className="text-xl leading-none text-gold">
              Tầng {t.layer}/{TECHNIQUE_RULES.maxLayer}
              {t.rank > 0 ? ` · ${techniqueTitle(t)}` : ""}
            </span>
            <span className="text-base text-muted">
              {need > 0
                ? `thuần thục ${vn(Math.min(t.mastery, need))}/${vn(need)}`
                : "đã tới cực hạn"}
            </span>
          </p>
          <ProgressBar value={need > 0 ? t.mastery / need : 1} label="Thuần thục" />
        </>
      ) : null}
      <div className="px-inset flex flex-col gap-1 px-2.5 py-2 leading-tight">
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
        {skillOf(d) ? (
          <p className="m-0 text-base text-muted">
            Làm chiêu chính thì vào trận có sẵn ở cấp {rank}
            {nextStage ? `, từ tầng ${nextStage.fromLayer} là cấp ${rank + 1}` : ""}.
          </p>
        ) : null}
      </div>
      {known && !max ? (
        <p className="m-0 text-base leading-tight text-muted">
          Lắp rồi đi trận thì thuần thục tự đầy. Không muốn chờ thì dùng Ngộ đạo.
        </p>
      ) : null}
    </div>
  );
}

const techniqueBreakNeed = (t: TechniqueView): number => {
  const c = techniqueBreakCheck(t, { realmLevel: 0, insight: 0, stones: 0 } as Have);
  return c.next ? c.need : 0;
};

/** Nút Lên tầng luôn ghi giá. */
export function LayerButton({
  t,
  have,
  busy,
  onClick,
}: {
  t: TechniqueView;
  have: Have;
  busy: boolean;
  onClick: () => void;
}) {
  if (t.layer >= TECHNIQUE_RULES.maxLayer)
    return (
      <Button className="min-h-14 px-1!" disabled sub="mạnh tiếp ở thẻ Đột phá">
        Đã đủ {TECHNIQUE_RULES.maxLayer} tầng
      </Button>
    );
  const cost = techniqueLayerCost(t.layer, t.quality, t.mastery);
  return (
    <Button
      variant="gold"
      className="min-h-14 px-1! text-2xl"
      disabled={busy || have.insight < cost}
      sub={<Price cost={{ "ngo-dao": cost }} have={{ "ngo-dao": have.insight }} />}
      onClick={onClick}
    >
      Lên tầng {t.layer + 1}
    </Button>
  );
}
