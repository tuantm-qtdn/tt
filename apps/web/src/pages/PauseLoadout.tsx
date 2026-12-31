import {
  type CombatElement,
  combatElement,
  elementMatchup,
  type Fusion,
  GAME_DATA,
  makeCatalog,
  maxLevelOf,
  type SheetStat,
  SKILL_SLOTS,
} from "@tt/shared";
import { useState } from "react";
import { ElementTag, MATCHUP_CLASS } from "../components/ui/Affinity.tsx";
import { AudioToggles } from "../components/ui/AudioToggles.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Confirm, Kv, Section } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import type { SkillEffect } from "../game/skill-info.ts";
import { SkillCell } from "./OwnedSkills.tsx";
import { fmtSheet, SHEET_STAT_INFO } from "./sheet-text.ts";
import type { HudSnapshot } from "../game/bridge.ts";

const cat = makeCatalog(GAME_DATA);
const defOf = (id: string) => cat.actives.get(id) ?? cat.passives.get(id);
const nameOf = (id: string) => defOf(id)?.name ?? id;

type Owned = Pick<HudSnapshot, "actives" | "passives">;

/** Công thức còn thiếu gì với những thứ đang cầm. `rank` nhỏ là gần xong hơn. */
export function recipeStatus(f: Fusion, own: Owned): { rank: number; text: string } {
  if (own.actives.some((s) => s.id === f.result)) return { rank: 3, text: "Đã hợp kích" };
  const level = own.actives.find((s) => s.id === f.skill)?.level;
  const passive = own.passives.some((s) => s.id === f.passive);
  const base = cat.actives.get(f.skill);
  const max = base ? maxLevelOf(base) : 0;
  if (level === undefined && !passive) return { rank: 4, text: "Chưa có cả hai" };
  if (level === undefined) return { rank: 2, text: `Thiếu ${nameOf(f.skill)}` };
  const need = [
    level < max ? `${nameOf(f.skill)} cấp ${level}/${max}` : null,
    passive ? null : `thiếu ${nameOf(f.passive)}`,
  ].filter((x) => x !== null);
  if (need.length === 0) return { rank: 0, text: "Đủ rồi, mở một rương là thành" };
  return { rank: passive || level === max ? 1 : 2, text: need.join(", ") };
}

const vn = (n: number) => Math.round(n).toLocaleString("vi-VN");
const TABS = [
  ["skills", "Thần thông"],
  ["fusions", "Hợp kích"],
  ["stats", "Chỉ số"],
] as const;
const STATS: readonly SheetStat[] = [
  "hp",
  "atk",
  "might",
  "armor",
  "regen",
  "cooldown",
  "area",
  "amount",
  "duration",
  "moveSpeed",
  "magnet",
  "growth",
  "luck",
];

/** Bảng tạm dừng: ba thẻ thần thông, hợp kích, chỉ số; Rút lui và Tiếp tục ghim ở đáy. */
export function PauseSheet({
  hud,
  open,
  title,
  dealt,
  stats,
  saved,
  onResume,
  onRetreat,
  onInspect,
  onGuide,
}: {
  hud: HudSnapshot;
  open: boolean;
  title: string;
  dealt: Readonly<Record<string, number>>;
  stats: Readonly<Partial<Record<SheetStat, number>>>;
  saved: boolean;
  onResume: () => void;
  onRetreat: () => void;
  onInspect: (id: string) => void;
  onGuide: () => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("skills");
  const [asking, setAsking] = useState(false);
  const recipes = GAME_DATA.fusions
    .map((f) => ({ f, ...recipeStatus(f, hud) }))
    .sort((a, b) => a.rank - b.rank);
  const near = recipes.filter((r) => r.rank <= 1).length;
  const total = Object.values(dealt).reduce((a, b) => a + b, 0) || 1;
  return (
    <>
      <Modal
        open={open}
        title={title}
        onClose={onResume}
        footer={
          <div className="grid grid-cols-[1fr_1.7fr] gap-2">
            <Button variant="danger" className="min-h-14 px-1!" onClick={() => setAsking(true)}>
              Rút lui
            </Button>
            <Button variant="primary" className="min-h-14 text-2xl!" onClick={onResume}>
              Tiếp tục
            </Button>
          </div>
        }
      >
        <div className="flex h-[56dvh] flex-col gap-2.5">
          <div role="tablist" aria-label="Tạm dừng" className="grid shrink-0 grid-cols-3 gap-1.5">
            {TABS.map(([key, name]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`px-btn min-h-11 px-1 pb-1 text-lg leading-none ${tab === key ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel-2"}`}
              >
                {name}
                {key === "fusions" && near > 0 ? <span className="text-jade"> {near}</span> : null}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-0.5"
          >
            {tab === "skills"
              ? [...hud.actives, ...hud.passives].map((s, i) => {
                  const slot = SKILL_SLOTS.find((x) => x.id === hud.slots[i]);
                  const def = defOf(s.id);
                  const hit = dealt[s.id];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onInspect(s.id)}
                      className="px-btn flex min-h-13 shrink-0 items-center gap-2.5 bg-panel-2 px-2 pb-1 text-left leading-none"
                    >
                      <SkillIcon skill={s.id} />
                      <span className="min-w-0 flex-1 text-lg leading-tight">
                        {nameOf(s.id)}
                        <span className="block text-base leading-none text-muted">
                          {slot ? <span className="text-jade">{slot.full} · </span> : null}
                          Cấp {s.level}/{def ? maxLevelOf(def) : s.level}
                        </span>
                      </span>
                      <span className="text-base text-gold">
                        {hit ? `${Math.round((hit / total) * 100)}% sát thương` : null}
                        {cat.passives.has(s.id) ? (
                          <span className="text-muted">bị động</span>
                        ) : null}
                      </span>
                      <span aria-hidden className="text-gold">
                        ›
                      </span>
                    </button>
                  );
                })
              : null}
            {tab === "fusions"
              ? recipes.map(({ f, rank, text }) => (
                  <Recipe key={f.id} f={f} rank={rank} text={text} own={hud} />
                ))
              : null}
            {tab === "stats" ? (
              <div className="px-inset flex flex-col gap-0.5 px-3 py-2">
                {STATS.map((k) => (
                  <p key={k} className="m-0 flex items-center gap-2 text-lg leading-tight">
                    <SmallIcon icon={SHEET_STAT_INFO[k].icon} />
                    <span className="flex-1 text-muted">{SHEET_STAT_INFO[k].name}</span>
                    <span>{fmtSheet(k, stats[k] ?? 0)}</span>
                  </p>
                ))}
              </div>
            ) : null}
          </div>
          <AudioToggles />
          <Button onClick={onGuide}>Hướng dẫn</Button>
        </div>
      </Modal>
      <Confirm
        open={asking}
        title="Rút lui?"
        yes="Rút lui"
        no="Đánh tiếp"
        onYes={onRetreat}
        onNo={() => setAsking(false)}
      >
        <p className="m-0">
          Trận này kết thúc luôn, không chơi tiếp được.
          {saved ? " Phần thưởng tính theo những gì đã đánh." : ""}
        </p>
        <p className="px-inset m-0 px-2 py-2 text-gold">
          Cấp {hud.level} · {vn(hud.kills)} yêu thú
          {hud.boss !== null ? " · boss chưa hạ" : ""}
        </p>
      </Confirm>
    </>
  );
}

/** Một công thức hợp kích: hai món cần, món thành, còn thiếu gì. Món chưa có thì tối đi. */
function Recipe({ f, rank, text, own }: { f: Fusion; rank: number; text: string; own: Owned }) {
  const has = (id: string) =>
    rank === 3 || own.actives.some((s) => s.id === id) || own.passives.some((s) => s.id === id);
  const dim = (on: boolean) => `flex shrink-0 ${on ? "" : "brightness-50"}`;
  return (
    <div
      className={`px-frame flex shrink-0 items-center gap-1.5 p-2 ${rank <= 1 ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"}`}
    >
      <span className={dim(has(f.skill))}>
        <SkillIcon skill={f.skill} label={nameOf(f.skill)} />
      </span>
      <span className="text-muted">+</span>
      <span className={dim(has(f.passive))}>
        <SkillIcon skill={f.passive} label={nameOf(f.passive)} />
      </span>
      <span className="text-muted">=</span>
      <span className={dim(rank <= 1 || rank === 3)}>
        <SkillIcon skill={f.result} />
      </span>
      <span className="min-w-0 flex-1 pl-1 text-lg leading-tight">
        <span className={rank <= 1 ? "text-gold" : ""}>{nameOf(f.result)}</span>
        <span
          className={`block text-base leading-tight ${rank === 0 || rank === 3 ? "text-jade" : "text-muted"}`}
        >
          {text}
        </span>
      </span>
    </div>
  );
}

/** Chi tiết một thần thông đang có: trị số, phần sát thương đã gây, còn thiếu gì để hợp kích. */
export function SkillSheet({
  id,
  hud,
  effect,
  dealt,
  zoneElement,
  onPick,
  onClose,
}: {
  id: string;
  hud: HudSnapshot;
  effect: SkillEffect | undefined;
  dealt: Readonly<Record<string, number>>;
  zoneElement: CombatElement;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const own = [...hud.actives, ...hud.passives];
  const cur = own.find((s) => s.id === id);
  const def = defOf(id);
  if (!cur || !def) return null;
  const skill = cat.actives.get(id);
  const el = skill ? combatElement(skill) : null;
  const m = el ? elementMatchup(el, zoneElement) : "neutral";
  const total = Object.values(dealt).reduce((a, b) => a + b, 0) || 1;
  const hit = dealt[id] ?? 0;
  const recipes = GAME_DATA.fusions.filter((f) => [f.skill, f.passive, f.result].includes(id));
  return (
    <Modal
      open
      title={def.name}
      onClose={onClose}
      footer={
        <Button variant="primary" className="min-h-14 text-2xl!" onClick={onClose}>
          Tiếp tục
        </Button>
      }
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {own.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === id}
              onClick={() => onPick(s.id)}
              className="flex min-h-11 shrink-0 items-center"
            >
              <SkillCell {...s} hot={s.id === id} />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="px-frame grid size-20 shrink-0 place-items-center bg-panel-2 [--px-c:var(--color-gold)]">
            <SkillIcon skill={id} zoom={2} />
          </span>
          <p className="m-0 min-w-0 flex-1 text-lg leading-tight">
            <span className="block text-base">
              {el ? <ElementTag id={el} /> : <span className="text-muted">Bị động</span>}
              {m === "neutral" ? null : (
                <span className={MATCHUP_CLASS[m]}>
                  {m === "countered" ? " · ▼ bị giới này khắc" : " · ▲ khắc giới này"}
                </span>
              )}
            </span>
            {def.desc}
          </p>
        </div>
        <div className="px-inset flex flex-col gap-0.5 px-3 py-2">
          <Kv name="Cấp">
            {cur.level}/{maxLevelOf(def)}
          </Kv>
          {skill ? (
            <Kv name="Sát thương đã gây">
              <span className="text-gold">
                {vn(hit)} · {Math.round((hit / total) * 100)}%
              </span>
            </Kv>
          ) : null}
          {effect?.style ? <Kv name="Cách đánh">{effect.style}</Kv> : null}
          {effect?.lines.map((l) => (
            <Kv key={l.label} name={l.label}>
              {l.to}
            </Kv>
          ))}
          {effect?.rider ? (
            <p className="m-0 text-base leading-tight text-gold">{effect.rider}</p>
          ) : null}
        </div>
        {recipes.length > 0 ? <Section title="Hợp kích" /> : null}
        {recipes.map((f) => (
          <Recipe key={f.id} f={f} {...recipeStatus(f, hud)} own={hud} />
        ))}
      </div>
    </Modal>
  );
}
