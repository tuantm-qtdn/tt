import {
  type ElementId,
  ELEMENTS,
  GAME_DATA,
  type GearStat,
  type ProcAct,
  type ProcWhen,
  QUALITIES,
  type QualityId,
  type ResolvedSecret,
  scrollTechnique,
  TECHNIQUE_KINDS,
  TECHNIQUE_RULES,
  type TechniqueKind,
  type TechniqueResult,
  type TechniqueView,
  computeStats,
  startingSkills,
  statsInputOf,
  techniqueStage,
  techniqueMasteryFor,
  wornTechniques,
  techniqueEffects,
  techniqueLayerCost,
  techniqueZone,
  TECHNIQUE_GRADES,
  type TechniqueGrade,
  TECHNIQUES_BY_ZONE,
} from "@tt/shared";
import { useState } from "react";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { QualityBadge } from "../components/ui/QualityBadge.tsx";
import { SkillIcon, SmallIcon, TechniqueIcon } from "../components/ui/SheetIcon.tsx";
import { Shine } from "../components/ui/Shine.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const def = (id: string) => GAME_DATA.techniques.find((t) => t.id === id);
const qColor = (q: string) => QUALITIES.find((x) => x.id === q)?.color;
const kindName = (k: TechniqueKind) => TECHNIQUE_KINDS.find((x) => x.id === k)?.name ?? k;
const elementName = (e: string) => ELEMENTS.find((x) => x.id === e)?.name ?? e;
const skillName = (id?: string) => GAME_DATA.activeSkills.find((s) => s.id === id)?.name ?? "";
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

function whenText(w: ProcWhen): string {
  switch (w.on) {
    case "every":
      return `Mỗi ${w.sec} giây`;
    case "hurt":
      return `Khi trúng đòn (hồi ${w.sec} giây)`;
    case "low":
      return `Khi máu dưới ${Math.round(w.below * 100)}% (hồi ${w.sec} giây)`;
    case "move":
      return `Đi liên tục ${num(w.sec)} giây`;
    case "kills":
      return `Mỗi ${w.count} yêu thú diệt được`;
    case "levelUp":
      return "Mỗi lần lên cấp trong trận";
  }
}

function actText(a: ProcAct): string {
  switch (a.do) {
    case "blast":
    case "strike": {
      const parts = [
        a.damage > 0 ? `gây ${Math.round(a.damage * 100)}% công` : "",
        a.slowPct > 0 ? `làm chậm ${a.slowPct}%` : "",
        a.do === "blast" && a.stunSec > 0 ? `choáng ${num(a.stunSec)} giây` : "",
      ].filter(Boolean);
      const where = a.do === "blast" ? "quanh người" : `giáng xuống ${a.count} chỗ`;
      return `${where} ${parts.join(", ")}`;
    }
    case "heal":
      return `hồi ${num(a.pct)}% sinh lực`;
    case "shield":
      return `khiên ${num(a.pct)}% sinh lực trong ${num(a.sec)} giây`;
    case "haste":
      return `tốc độ +${num(a.pct)}% trong ${num(a.sec)} giây`;
    case "might":
      return `sát thương +${num(a.pct)}% trong ${num(a.sec)} giây`;
    case "magnet":
      return "hút hết linh khí trên đất";
    case "dash":
      return "lướt đi theo hướng đang chạy, thoát đòn trong chốc lát";
  }
}

/** Các dòng hiệu ứng ở một tầng, đã tính phẩm và cùng hệ linh căn. */
export function effectLines(
  t: { techniqueId: string; quality: QualityId; layer: number },
  spiritRoot: readonly ElementId[],
): string[] {
  const e = techniqueEffects([t], spiritRoot, GAME_DATA);
  const lines: string[] = [];
  if (e.expPct) lines.push(`Tu vi sau trận +${num(e.expPct)}%`);
  for (const [el, v] of Object.entries(e.elementDamage))
    lines.push(`Thần thông hệ ${elementName(el)} +${num(v)}% sát thương`);
  for (const [k, v] of Object.entries(e.stats) as [GearStat, number][]) lines.push(fmtStat(k, v));
  if (e.favoredElement)
    lines.push(`Lên cấp dễ gặp thần thông hệ ${elementName(e.favoredElement)} hơn`);
  for (const s of e.secrets) lines.push(secretText(s));
  for (const p of e.procs) lines.push(`${whenText(p.when)}: ${p.acts.map(actText).join("; ")}`);
  return lines;
}

type Tab = "lap" | "hoc" | "bi-tich" | "so";

/** Mức mạnh vốn có của công pháp, nằm sau dòng loại và hệ. */
function Grade({ grade }: { grade: TechniqueGrade | undefined }) {
  const g = TECHNIQUE_GRADES.find((x) => x.id === grade);
  return g ? (
    <>
      {" "}
      · <span style={{ color: g.color }}>{g.name}</span>
    </>
  ) : null;
}

/** Màn Công pháp (mục 1.6, 2.7): ô theo loại, bí tịch chờ học, công pháp đã học. */
export function CongPhapPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  const { refresh } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("lap");
  const [kind, setKind] = useState<TechniqueKind | "">("");
  const [element, setElement] = useState<ElementId | "">("");
  const [grade, setGrade] = useState<TechniqueGrade | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!player) return null;

  const learned = player.techniques;
  const worn = wornTechniques(learned, me.techniques);
  const mainId = worn.find((x) => def(x.techniqueId)?.kind === "cong-kich")?.techniqueId;
  const root = player.spiritRoot.elements;
  const scrolls = player.stacks.flatMap((s) => {
    const id = scrollTechnique(s.code);
    const t = id ? def(id) : undefined;
    return t && s.qty > 0 ? [{ t, quality: s.quality, qty: s.qty }] : [];
  });
  const open = learned.find((x) => x.techniqueId === openId) ?? null;

  const shown = learned.filter(
    (x) =>
      (!kind || def(x.techniqueId)?.kind === kind) &&
      (!element || def(x.techniqueId)?.element === element) &&
      (!grade || def(x.techniqueId)?.grade === grade),
  );

  const learn = (techniqueId: string, quality: QualityId) => {
    setBusy(true);
    setMsg(null);
    api<TechniqueResult>("POST", "/techniques/learn", { techniqueId, quality })
      .then(async (r) => {
        await refresh();
        setMsg(`Đã học ${def(r.technique.techniqueId)?.name}.`);
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="m-0 text-3xl text-gold">Công pháp</h1>
        <span className="flex items-center gap-1 text-lg">
          <SmallIcon icon="ngo-dao" label="Ngộ đạo điểm" />
          {(player.currencies["ngo-dao"] ?? 0).toLocaleString("vi-VN")}
        </span>
      </header>

      <CharacterPicker player={player} />
      <StartKit player={player} characterId={me.id} />
      <div role="group" aria-label="Xem" className="grid grid-cols-4 gap-1">
        {(
          [
            ["lap", "Đang lắp"],
            ["hoc", `Đã học ${learned.length}`],
            ["bi-tich", `Bí tịch ${scrolls.reduce((n, x) => n + x.qty, 0)}`],
            ["so", "Sổ"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              setKind("");
              setElement("");
              setGrade("");
            }}
            className={`px-frame min-h-11 text-lg ${
              tab === id ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "lap" ? (
        <section aria-label="Đang lắp" className="flex flex-col gap-2">
          {[...TECHNIQUE_KINDS]
            .sort((a, b) => Number(b.id === "cong-kich") - Number(a.id === "cong-kich"))
            .flatMap((k) => {
              const mine = worn.filter((x) => def(x.techniqueId)?.kind === k.id);
              const role = (main: boolean) =>
                k.id === "cong-kich" ? `Công kích · ${main ? "chủ tu" : "phụ tu"}` : k.name;
              return [
                ...mine.map((x) => (
                  <TechniqueRow
                    key={x.techniqueId}
                    t={x}
                    role={role(x.techniqueId === mainId)}
                    main={x.techniqueId === mainId}
                    spiritRoot={root}
                    onClick={() => setOpenId(x.techniqueId)}
                  />
                )),
                ...Array.from(
                  { length: Math.max(0, TECHNIQUE_RULES.slots[k.id] - mine.length) },
                  (_, i) => (
                    <button
                      key={`${k.id}-${i}`}
                      type="button"
                      onClick={() => {
                        setTab("hoc");
                        setKind(k.id);
                      }}
                      className="px-frame flex min-h-12 items-center gap-3 bg-panel-2 px-3 text-left text-lg text-muted"
                    >
                      <span className="text-2xl">+</span>
                      {role(mine.length === 0 && i === 0)}
                    </button>
                  ),
                ),
              ];
            })}
        </section>
      ) : null}

      {msg ? <Card className="text-lg text-gold">{msg}</Card> : null}

      {tab === "bi-tich" && scrolls.length === 0 ? (
        <p className="m-0 text-lg text-muted">
          Chưa có bí tịch nào. Boss chắc chắn rơi, tinh anh thỉnh thoảng.
        </p>
      ) : null}
      {tab === "bi-tich" && scrolls.length > 0 ? (
        <section aria-label="Bí tịch" className="flex flex-col gap-2">
          {scrolls.map(({ t, quality, qty }) => {
            const known = learned.find((x) => x.techniqueId === t.id);
            const worse =
              known &&
              (QUALITIES.find((q) => q.id === known.quality)?.tier ?? 0) >=
                (QUALITIES.find((q) => q.id === quality)?.tier ?? 0);
            return (
              <Card key={`${t.id}-${quality}`} className="flex items-center gap-3">
                <span
                  className="px-frame relative p-0.5"
                  style={{ ["--px-c" as string]: qColor(quality) }}
                >
                  <TechniqueIcon technique={t.id} />
                  <Shine quality={quality} seed={t.id} />
                </span>
                <div className="min-w-0 flex-1 text-lg">
                  <div>
                    {t.name} <span className="text-muted">×{qty}</span>
                  </div>
                  <div className="text-base text-muted">
                    {kindName(t.kind)} · hệ {elementName(t.element)} ·{" "}
                    <span style={{ color: qColor(quality) }}>
                      {QUALITIES.find((q) => q.id === quality)?.name}
                    </span>
                    <Grade grade={t.grade} />
                    {worse ? " · đã học phẩm bằng hoặc cao hơn" : ""}
                  </div>
                </div>
                <Button disabled={busy || Boolean(worse)} onClick={() => learn(t.id, quality)}>
                  {known ? "Nâng phẩm" : "Học"}
                </Button>
              </Card>
            );
          })}
        </section>
      ) : null}

      {tab === "hoc" ? (
        <section aria-label="Đã học" className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1">
            <select
              aria-label="Lọc theo loại"
              value={kind}
              onChange={(e) => setKind(e.target.value as TechniqueKind | "")}
              className="px-frame min-h-11 min-w-0 bg-panel px-1 text-lg text-text"
            >
              <option value="">Mọi loại</option>
              {TECHNIQUE_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo hệ"
              value={element}
              onChange={(e) => setElement(e.target.value as ElementId | "")}
              className="px-frame min-h-11 min-w-0 bg-panel px-1 text-lg text-text"
            >
              <option value="">Mọi hệ</option>
              {ELEMENTS.map((x) => (
                <option key={x.id} value={x.id}>
                  Hệ {x.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo mức mạnh"
              value={grade}
              onChange={(e) => setGrade(e.target.value as TechniqueGrade | "")}
              className="px-frame min-h-11 min-w-0 bg-panel px-1 text-lg text-text"
            >
              <option value="">Mọi mức</option>
              {TECHNIQUE_GRADES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          {shown.length === 0 ? (
            <p className="m-0 text-lg text-muted">
              {kind || element || grade
                ? "Chưa học công pháp nào khớp bộ lọc."
                : "Chưa học công pháp nào."}{" "}
              Hạ boss hoặc tinh anh để nhận bí tịch.
            </p>
          ) : (
            shown.map((x) => {
              const t = def(x.techniqueId);
              return (
                <TechniqueRow
                  key={x.techniqueId}
                  t={x}
                  role={`${t ? kindName(t.kind) : ""} · hệ ${t ? elementName(t.element) : ""}${
                    me.techniques.includes(x.techniqueId) ? " · đang lắp" : ""
                  }`}
                  spiritRoot={root}
                  onClick={() => setOpenId(x.techniqueId)}
                />
              );
            })
          )}
        </section>
      ) : null}

      {tab === "so" ? <Codex learned={learned.map((x) => x.techniqueId)} /> : null}

      {open ? (
        <TechniqueDetail
          t={open}
          characterId={me.id}
          worn={me.techniques.includes(open.techniqueId)}
          main={open.techniqueId === mainId}
          spiritRoot={root}
          insight={player.currencies["ngo-dao"] ?? 0}
          onClose={() => setOpenId(null)}
          onChanged={refresh}
        />
      ) : null}
    </div>
  );
}

/** Toàn bộ công pháp xếp theo giới mở khóa, để người chơi biết quyển mình muốn rơi ở đâu. */
function Codex({ learned }: { learned: readonly string[] }) {
  const zones = [...GAME_DATA.zones].sort((a, b) => a.tier - b.tier);
  return (
    <>
      <p className="m-0 text-lg text-muted">
        Tới giới nào thì bí tịch của giới đó mới bắt đầu rơi, và rơi tiếp ở mọi giới sau. Quyển mạnh
        rơi hiếm hơn.
      </p>
      {zones.map((z) => {
        const ids = TECHNIQUES_BY_ZONE[z.id] ?? [];
        return (
          <section
            key={z.id}
            aria-label={z.name}
            className="px-frame flex flex-col gap-2 bg-panel p-2"
          >
            <h2 className="m-0 flex items-baseline justify-between text-xl text-gold">
              {z.name}
              <span className="text-base text-muted">
                đã học {ids.filter((id) => learned.includes(id)).length}/{ids.length}
              </span>
            </h2>
            {ids.map((id) => {
              const t = def(id);
              if (!t) return null;
              const known = learned.includes(id);
              return (
                <div key={id} className="flex items-center gap-2">
                  <span className={known ? "" : "opacity-50"}>
                    <TechniqueIcon technique={id} />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className={`text-lg ${known ? "text-jade" : ""}`}>{t.name}</div>
                    <div className="text-base text-muted">
                      {kindName(t.kind)} · hệ {elementName(t.element)}
                      <Grade grade={t.grade} />
                    </div>
                    {t.skill || t.proc ? (
                      <div className="text-base text-muted">
                        {t.skill ? `${skillName(t.skill)}: ` : ""}
                        {t.desc}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

/** Bộ khởi đầu của tu sĩ: những gì có sẵn ngay khi vào trận. */
function StartKit({ player, characterId }: { player: Player; characterId: string }) {
  const { items } = useInventory();
  const character = GAME_DATA.characters.find((c) => c.id === characterId);
  if (!character) return null;
  const gear = (items ?? []).filter((i) => i.equippedBy === characterId);
  const stats = computeStats(statsInputOf(player, characterId, gear), GAME_DATA);
  const rules = GAME_DATA.runRules;
  const actives = startingSkills(character.startSkill, stats).slice(0, rules.maxActiveSkills);
  const passives = stats.secrets.flatMap((s) => (s.kind === "passive" ? [s] : []));
  const kit = [
    ...actives.map((s) => ({
      ...s,
      from:
        s.id === character.startSkill
          ? "Tu sĩ"
          : stats.startSkills.some((x) => x.id === s.id)
            ? "Chủ tu"
            : "Pháp bảo",
    })),
    ...passives.map((s) => ({ id: s.passive, level: s.level, from: "Bí thuật" })),
  ];
  const el = stats.favoredElement;
  return (
    <section aria-label="Khi vào trận" className="px-frame bg-panel p-2 [--px-c:var(--color-jade)]">
      <h2 className="m-0 text-xl text-gold">Khi vào trận</h2>
      <div className="mt-2 flex flex-wrap justify-around gap-y-2">
        {kit.map((s) => (
          <div key={s.id} className="flex w-[66px] flex-col items-center gap-1">
            <span
              className={`px-frame relative grid size-12 place-items-center bg-panel-2 ${
                s.from === "Chủ tu" ? "[--px-c:var(--color-gold)]" : ""
              }`}
            >
              <SkillIcon
                skill={s.id}
                label={`${skillName(s.id) || GAME_DATA.passiveSkills.find((p) => p.id === s.id)?.name} cấp ${s.level}`}
              />
              <span className="absolute -right-1 -top-1 bg-ink px-0.5 text-sm leading-none text-gold">
                {s.level}
              </span>
            </span>
            <span className="text-sm leading-none text-muted">{s.from}</span>
          </div>
        ))}
        <div className="flex w-[66px] flex-col items-center gap-1">
          <span className="px-frame grid size-12 place-items-center bg-panel-2 text-xl text-muted">
            +{rules.maxActiveSkills - actives.length}
          </span>
          <span className="text-sm leading-none text-muted">Trong trận</span>
        </div>
      </div>
      {el ? (
        <p className="m-0 mt-2 flex items-center gap-1 text-base text-muted">
          <SmallIcon icon={`he-${el}`} /> Lên cấp dễ gặp thần thông hệ {elementName(el)} hơn
        </p>
      ) : null}
    </section>
  );
}

function TechniqueRow({
  t,
  role,
  main = false,
  spiritRoot,
  onClick,
}: {
  t: TechniqueView;
  role: string;
  main?: boolean;
  spiritRoot: readonly ElementId[];
  onClick: () => void;
}) {
  const d = def(t.techniqueId);
  const stage = techniqueStage(t.layer);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-frame flex items-center gap-3 p-2 text-left ${
        main ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
      }`}
    >
      <span
        className="px-frame relative grid size-11 shrink-0 place-items-center bg-panel-2"
        style={{ ["--px-c" as string]: qColor(t.quality) }}
      >
        <TechniqueIcon technique={t.techniqueId} />
        <Shine quality={t.quality} seed={t.techniqueId} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2 leading-none">
          <span className="min-w-0 truncate text-lg leading-tight">{d?.name}</span>
          <span className="shrink-0 text-base text-gold">
            {stage.name} {t.layer}
          </span>
        </span>
        <span className="text-base leading-none text-muted">
          {role}
          <Grade grade={d?.grade} />
        </span>
        <span className="text-base leading-tight text-jade">
          {main ? `Có sẵn ${skillName(d?.skill)} cấp ${stage.rank}` : effectLines(t, spiritRoot)[0]}
        </span>
      </span>
    </button>
  );
}

function TechniqueDetail({
  t,
  characterId,
  worn,
  main,
  spiritRoot,
  insight,
  onClose,
  onChanged,
}: {
  t: TechniqueView;
  characterId: string;
  worn: boolean;
  main: boolean;
  spiritRoot: readonly ElementId[];
  insight: number;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const d = def(t.techniqueId);
  if (!d) return null;
  const same = spiritRoot.includes(d.element);
  const max = t.layer >= TECHNIQUE_RULES.maxLayer;
  const cost = max ? 0 : techniqueLayerCost(t.layer, t.quality, t.mastery);
  const need = max ? 0 : techniqueMasteryFor(t.layer, t.quality);
  const stage = techniqueStage(t.layer);
  const now = effectLines(t, spiritRoot);
  const next = max ? [] : effectLines({ ...t, layer: t.layer + 1 }, spiritRoot);

  const run = (path: string, done: (r: TechniqueResult) => string) => {
    setBusy(true);
    setMsg(null);
    api<TechniqueResult>("POST", path, { characterId })
      .then(async (r) => {
        await onChanged();
        setMsg(done(r));
      })
      .catch((e: unknown) => setMsg(errText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <Modal open title={d.name} onClose={onClose}>
      <div className="flex flex-col gap-2 text-lg">
        <div className="flex items-center gap-3">
          <span
            className="px-frame relative bg-panel-2 p-1"
            style={{ ["--px-c" as string]: qColor(t.quality) }}
          >
            <TechniqueIcon technique={d.id} zoom={2} />
            <Shine quality={t.quality} seed={d.id} />
          </span>
          <div>
            <QualityBadge quality={t.quality} />
            <div className="text-muted">
              {kindName(d.kind)} · hệ {elementName(d.element)}
              <Grade grade={d.grade} />
            </div>
            <div className="text-muted">Mở khóa: {techniqueZone(d.id)?.name}</div>
            {same ? (
              <div className="text-jade">
                Cùng hệ linh căn +{Math.round(TECHNIQUE_RULES.sameElementBonus * 100)}%
              </div>
            ) : null}
          </div>
        </div>
        <p className="m-0 text-muted">{d.desc}</p>
        <section className="px-frame bg-panel-2 p-2">
          <div className="flex justify-between">
            <span className="text-gold">
              {stage.name} · tầng {t.layer}/{TECHNIQUE_RULES.maxLayer}
            </span>
            {max ? null : (
              <span className="text-muted">
                {t.mastery.toLocaleString("vi-VN")}/{need.toLocaleString("vi-VN")}
              </span>
            )}
          </div>
          <div className="my-2">
            <ProgressBar value={max ? 1 : t.mastery / need} label="Thành thục" />
          </div>
          <p className="m-0 text-base text-muted">
            {max ? "Đã đạt tầng cao nhất." : "Lắp vào ô rồi đi trận thì thành thục tăng."}
          </p>
        </section>
        {d.skill ? (
          <section
            aria-label="Mốc thành thục"
            className="px-frame flex flex-col gap-2 bg-panel-2 p-2"
          >
            <p className="m-0 text-base leading-tight text-muted">
              Chủ tu: vào trận có sẵn {skillName(d.skill)}. Phụ tu: dễ gặp {skillName(d.skill)} khi
              lên cấp.
            </p>
            {TECHNIQUE_RULES.stages.map((s, i) => {
              const on = i < stage.rank;
              return (
                <div
                  key={s.name}
                  className={`flex items-center gap-2 leading-none ${on ? "" : "opacity-60"}`}
                >
                  <span className={on ? "text-jade" : "text-muted"}>
                    <PixelIcon name={on ? "check" : "lock"} size={16} />
                  </span>
                  <span className={`w-24 shrink-0 ${on ? "text-gold" : ""}`}>{s.name}</span>
                  <span className="text-base leading-tight">
                    Tầng {s.fromLayer}: vào trận ở cấp {i + 1}
                  </span>
                </div>
              );
            })}
          </section>
        ) : null}
        <section className="px-frame bg-panel-2 p-2">
          {now.map((l) => (
            <p key={l} className="m-0">
              {l}
            </p>
          ))}
        </section>
        {!max ? (
          <section className="px-frame bg-panel-2 p-2">
            <h3 className="m-0 text-lg text-muted">Tầng {t.layer + 1}</h3>
            {next.map((l) => (
              <p key={l} className="m-0 text-jade">
                {l}
              </p>
            ))}
          </section>
        ) : null}
        {msg ? <p className="m-0 text-gold">{msg}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          {worn ? (
            <Button
              disabled={busy}
              onClick={() => run(`/techniques/${d.id}/unequip`, () => "Đã tháo.")}
            >
              Tháo
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={busy}
              onClick={() =>
                run(`/techniques/${d.id}/equip`, () => "Đã lắp, trận sau có hiệu lực.")
              }
            >
              Lắp
            </Button>
          )}
          <Button
            variant="gold"
            disabled={busy || max || insight < cost}
            onClick={() =>
              run(`/techniques/${d.id}/upgrade`, (r) => `Lên tầng ${r.technique.layer}.`)
            }
          >
            Lĩnh ngộ
          </Button>
        </div>
        {worn && !main && d.kind === "cong-kich" ? (
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => run(`/techniques/${d.id}/main`, () => "Đã đặt làm chủ tu.")}
          >
            Đặt làm chủ tu
          </Button>
        ) : null}
        {max ? null : (
          <p className="m-0 text-base text-muted">
            Lĩnh ngộ: dùng {cost.toLocaleString("vi-VN")} Ngộ đạo bù phần còn thiếu để lên tầng{" "}
            {t.layer + 1} (đang có {insight.toLocaleString("vi-VN")}).
          </p>
        )}
      </div>
    </Modal>
  );
}
