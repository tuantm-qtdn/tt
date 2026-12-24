import {
  type Character,
  type CharacterSheet,
  CHARACTER_TIERS,
  characterRow,
  characterUnlock,
  highestRealm,
  REALMS,
  GAME_DATA,
  GEAR_SLOTS,
  type ItemView,
  masteryExpFor,
  masteryLevel,
  meridianPoints,
  SHEET_STATS,
  type SheetStat,
  characterElement,
  ELEMENT_COUNTERS,
} from "@tt/shared";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSheet } from "../api/sheet.ts";
import { selectCharacter, useSelectedCharacter } from "../app/selected-character.ts";
import { counterOf, ElementTag } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemCell } from "../components/ui/ItemCell.tsx";
import { LucChienTable } from "../components/ui/LucChien.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { CharacterIcon, ItemIcon, SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { fmtStat } from "./HanhTrangPage.tsx";
import { fmtPart, fmtSheet, SHEET_STAT_INFO, SOURCE_NAME } from "./sheet-text.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Thông thạo cho giao diện: cấp, phần trăm tới cấp sau, điểm còn lại. */
export function masteryView(
  characterId: string,
  exp: number,
  opened: readonly string[],
): { level: number; progress: number; nextSec: number | null; points: number } {
  const level = masteryLevel(exp, GAME_DATA);
  const max = level >= GAME_DATA.masteryRules.maxLevel;
  const from = masteryExpFor(level, GAME_DATA);
  const to = masteryExpFor(level + 1, GAME_DATA);
  return {
    level,
    progress: max ? 1 : (exp - from) / (to - from),
    nextSec: max ? null : to - exp,
    points: meridianPoints(characterId, exp, opened, GAME_DATA),
  };
}

type View = "power" | "stats" | "talent" | "dao";

/** Màn Tu sĩ (mục 1.8b, 2.7): chọn tu sĩ, đồ đang mặc, chỉ số, thiên phú, đạo tâm, kinh mạch. */
export function TuSiPage() {
  const player = usePlayer();
  const { items, error } = useInventory();
  const selected = useSelectedCharacter(player);
  // Tu sĩ chưa mở khóa chỉ xem được, không chọn được, nên giữ riêng.
  const [peek, setPeek] = useState<string | null>(null);
  if (!player) return null;
  const c = GAME_DATA.characters.find((x) => x.id === (peek ?? selected));
  if (!c) return null;
  const isUnlocked = (id: string) => player.characters.some((x) => x.id === id && x.unlocked);
  const pick = (id: string) => {
    if (isUnlocked(id)) {
      selectCharacter(id);
      setPeek(null);
    } else setPeek(id);
  };

  return (
    <div className="flex flex-col gap-3 p-3">
      <div role="group" aria-label="Chọn tu sĩ" className="grid grid-cols-5 gap-1.5">
        {GAME_DATA.characters.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-label={`${x.name}${isUnlocked(x.id) ? "" : ", chưa mở khóa"}`}
            aria-pressed={x.id === c.id}
            onClick={() => pick(x.id)}
            className={`px-frame grid h-12 place-items-center ${
              x.id === c.id ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"
            }`}
          >
            <span className={isUnlocked(x.id) ? "" : "brightness-[.35] grayscale"}>
              <CharacterIcon character={x.id} />
            </span>
          </button>
        ))}
      </div>
      {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
      {isUnlocked(c.id) ? (
        <Unlocked key={c.id} c={c} player={player} items={items} />
      ) : (
        <Locked key={c.id} c={c} player={player} onUnlocked={() => pick(c.id)} />
      )}
    </div>
  );
}

const Portrait = ({ c, dim = false }: { c: Character; dim?: boolean }) => (
  <div
    className="px-frame grid h-[136px] w-full place-items-center"
    style={{
      backgroundImage: "linear-gradient(#0a0d1499, #0a0d1499), url(/sprites/scene-dong-phu.png)",
      backgroundSize: "auto, 1024px 256px",
      backgroundPosition: "0 0, -600px -76px",
      imageRendering: "pixelated",
    }}
  >
    <span className={dim ? "brightness-[.35] grayscale" : ""}>
      <CharacterIcon character={c.id} zoom={4} />
    </span>
  </div>
);

const TIER_COLOR = {
  pham: "text-muted",
  linh: "text-jade",
  dia: "text-qi",
  thien: "text-gold",
} as const;

function TierBadge({ c }: { c: Character }) {
  const t = CHARACTER_TIERS[c.tier];
  return (
    <p className={`m-0 mt-1 text-center text-lg leading-none ${TIER_COLOR[c.tier]}`}>
      Bậc {t.name}
      {t.power > 0 ? ` · mạnh hơn ${t.power}%` : ""}
    </p>
  );
}

const LEFT = GEAR_SLOTS.slice(0, 5);
const RIGHT = GEAR_SLOTS.slice(5);

function Unlocked({
  c,
  player,
  items,
}: {
  c: Character;
  player: Player;
  items: ItemView[] | null;
}) {
  const navigate = useNavigate();
  const [view, setView] = useState<View>("power");
  const row = characterRow(player, c.id);
  const m = masteryView(c.id, row.masteryExp, row.meridians);
  const summary = useSheet(player, c.id, items);
  const sheet = summary?.sheet;

  const column = (slots: typeof GEAR_SLOTS) => (
    <div className="flex flex-col gap-1.5">
      {slots.map((s) => {
        const it = items?.find((i) => i.equippedBy === c.id && i.slot === s.id);
        const go = () => void navigate(`/hanh-trang?slot=${s.id}`);
        return (
          <div key={s.id} className="grid w-12">
            {it ? (
              <ItemCell item={it} onClick={go} />
            ) : (
              <button
                type="button"
                onClick={go}
                aria-label={`${s.name}: trống, mở túi đồ`}
                className="px-frame grid aspect-square place-items-center bg-panel-2"
              >
                <span className="opacity-20 brightness-0 invert">
                  <ItemIcon item={GAME_DATA.gearTemplates.find((t) => t.slot === s.id)?.id ?? ""} />
                </span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <section aria-label="Đồ đang mặc" className="flex justify-between gap-3">
        {column(LEFT)}
        <div className="flex min-w-0 flex-1 flex-col items-center justify-between text-center">
          <div>
            <h1 className="m-0 text-[28px] font-normal leading-none text-gold">{c.name}</h1>
            <p className="m-0 mt-1 text-lg leading-none text-muted">
              {REALMS[row.realmLevel]?.name}
            </p>
            <TierBadge c={c} />
          </div>
          <Portrait c={c} />
          <p className="px-frame m-0 bg-gold px-3 pb-1 text-2xl text-[#2b1d05] [--px-c:var(--color-gold)]">
            Lực chiến {sheet ? sheet.power.toLocaleString("vi-VN") : "…"}
          </p>
        </div>
        {column(RIGHT)}
      </section>

      <Segmented
        label="Thông tin tu sĩ"
        options={[
          ["power", "Sức mạnh"],
          ["stats", "Chỉ số"],
          ["talent", "Thiên phú"],
          ["dao", "Đạo tâm"],
        ]}
        value={view}
        onChange={setView}
      />
      {view === "power" || view === "stats" ? (
        !summary ? (
          <p className="m-0 text-lg text-muted">Đang xem mạch…</p>
        ) : view === "power" ? (
          <LucChienTable {...summary} characterId={c.id} />
        ) : (
          <Stats sheet={summary.sheet} />
        )
      ) : view === "talent" ? (
        <Card className="flex flex-col gap-2 text-lg">
          <Intro c={c} />
          <div className="flex items-baseline justify-between">
            <span>Thông thạo cấp {m.level}</span>
            <span className="text-base text-muted">
              {m.nextSec === null ? "Tối đa" : `còn ${Math.ceil(m.nextSec / 60)} phút chơi`}
            </span>
          </div>
          <ProgressBar value={m.progress} label={`Thông thạo ${c.name}`} />
        </Card>
      ) : (
        <DaoTamList characterId={c.id} done={row.daoTam} />
      )}
      <Link
        to={`/tu-si/${c.id}/kinh-mach`}
        className="px-btn flex min-h-11 items-center justify-center bg-panel pb-1 text-xl text-text no-underline"
      >
        Kinh mạch đồ
        {m.points > 0 ? <span className="text-gold">&nbsp;({m.points} điểm chưa dùng)</span> : null}
      </Link>
    </>
  );
}

/** Bảng chỉ số lúc vào trận; bấm một dòng để xem nó đến từ đâu. */
function Stats({ sheet }: { sheet: CharacterSheet }) {
  const [sel, setSel] = useState<SheetStat>("atk");
  const info = SHEET_STAT_INFO[sel];
  const parts = sheet.sources.filter((s) => s.values[sel] !== 0);
  return (
    <>
      <section aria-label="Chỉ số" className="px-frame grid grid-cols-2 gap-x-1 bg-panel p-1">
        {SHEET_STATS.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === sel}
            onClick={() => setSel(s)}
            className={`flex min-h-9 items-center gap-1.5 px-1.5 text-lg ${
              s === sel
                ? "bg-on shadow-[inset_0_0_0_2px_var(--color-gold)]"
                : (i >> 1) % 2 === 0
                  ? "bg-bar"
                  : ""
            }`}
          >
            <SmallIcon icon={SHEET_STAT_INFO[s].icon} />
            <span className="flex-1 whitespace-nowrap text-left text-muted">
              {SHEET_STAT_INFO[s].name}
            </span>
            {fmtSheet(s, sheet.values[s])}
          </button>
        ))}
      </section>
      <section aria-live="polite" className="px-inset p-2.5 text-lg leading-tight">
        <h2 className="m-0 flex justify-between text-xl font-normal text-gold">
          <span>{info.name}</span>
          <span>{fmtSheet(sel, sheet.values[sel])}</span>
        </h2>
        <p className="m-0 mb-1">{info.desc}</p>
        {parts.length === 0 ? (
          <p className="m-0 text-muted">Chưa có nguồn nào cộng chỉ số này.</p>
        ) : (
          parts.map((p) => (
            <p key={p.source} className="m-0 flex justify-between">
              <span className="text-muted">{SOURCE_NAME[p.source]}</span>
              <span>{fmtPart(sel, p.values[sel])}</span>
            </p>
          ))
        )}
      </section>
    </>
  );
}

function Intro({ c }: { c: Character }) {
  const skill = GAME_DATA.activeSkills.find((s) => s.id === c.startSkill);
  const el = characterElement(c);
  return (
    <>
      <p className="m-0 text-muted">{c.desc}</p>
      <div className="flex items-center gap-2">
        {skill ? <SkillIcon skill={skill.id} /> : null}
        <span>
          <span className="text-muted">Thần thông: </span>
          {skill?.name ?? c.startSkill}
        </span>
      </div>
      <p className="m-0">
        <span className="text-muted">Hệ: </span>
        <ElementTag id={el} /> <span className="text-muted">khắc</span>{" "}
        <ElementTag id={ELEMENT_COUNTERS[el]} />
        <span className="text-muted">, sợ</span> <ElementTag id={counterOf(el)} />
      </p>
      <p className="m-0">
        <span className="text-muted">Thiên phú: </span>
        {c.talentDesc}
      </p>
    </>
  );
}

function Locked({
  c,
  player,
  onUnlocked,
}: {
  c: Character;
  player: Player;
  onUnlocked: () => void;
}) {
  const { refresh } = useGame();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cond = characterUnlock(c, { realmLevel: highestRealm(player), ...player.records });
  const unlock = () => {
    setBusy(true);
    setMsg(null);
    api("POST", `/characters/${c.id}/unlock`)
      .then(async () => {
        await refresh();
        onUnlocked();
      })
      .catch((e: unknown) => {
        setMsg(errText(e));
        setBusy(false);
      });
  };
  return (
    <Card className="flex flex-col gap-3 text-lg">
      <h1 className="m-0 text-center text-[28px] font-normal leading-none text-gold">{c.name}</h1>
      <TierBadge c={c} />
      <Portrait c={c} dim />
      <Intro c={c} />
      <p className="m-0">
        <span className="text-muted">Mở khóa: </span>
        {cond.text}
      </p>
      {msg ? <p className="m-0 text-[#f87171]">{msg}</p> : null}
      <Button variant="primary" disabled={busy || !cond.met} onClick={unlock}>
        {cond.met ? "Mở khóa" : "Chưa đủ điều kiện"}
      </Button>
    </Card>
  );
}

/** Đạo tâm (mục 1.8b): 5 thử thách riêng, đã xong thì có dấu và danh hiệu. */
function DaoTamList({ characterId, done }: { characterId: string; done: readonly string[] }) {
  const list = GAME_DATA.daoTam.filter((d) => d.characterId === characterId);
  const titles = list
    .filter((d) => done.includes(d.id) && d.reward.title)
    .map((d) => d.reward.title);
  return (
    <Card className="text-lg">
      <h2 className="m-0 mb-1 text-xl font-normal">
        Đã xong {list.filter((d) => done.includes(d.id)).length}/{list.length}
        {titles.length > 0 ? <span className="text-gold"> · {titles.join(", ")}</span> : null}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {list.map((d) => {
          const ok = done.includes(d.id);
          return (
            <li key={d.id} className={ok ? "text-jade" : ""}>
              {ok ? "✓ " : "○ "}
              <span className={ok ? "" : "text-gold"}>{d.name}</span>: {d.desc}
              <span className="block text-base text-muted">
                Thưởng {d.reward.insight} Ngộ đạo,{" "}
                {fmtStat(d.reward.stat.stat, d.reward.stat.value)}
                {d.reward.title ? `, danh hiệu "${d.reward.title}"` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
