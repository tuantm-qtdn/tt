import {
  type Character,
  type CharacterSheet,
  CHARACTER_TIERS,
  characterRow,
  characterNeeds,
  highestRealm,
  GAME_DATA,
  type ItemView,
  type Look,
  lookOf,
  outfitsOf,
  PLAIN_LOOK,
  masteryExpFor,
  masteryLevel,
  meridianPoints,
  SHEET_STATS,
  type SheetStat,
  characterElement,
  ELEMENT_COUNTERS,
  characterCombatElement,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSheet } from "../api/sheet.ts";
import { selectCharacter, useSelectedCharacter } from "../app/selected-character.ts";
import { counterOf, ElementTag } from "../components/ui/Affinity.tsx";
import { Arrow, around } from "../components/ui/Arrow.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { LucChienTable } from "../components/ui/LucChien.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { RerollRoot, RootAwakening, RootDetail, RootView } from "../components/ui/SpiritRoot.tsx";
import {
  homeStyle,
  IconButton,
  SCENE_FLOOR,
  Screen,
  STAGE,
  useSceneZoom,
} from "../components/ui/Screen.tsx";
import { ItemIcon, OutfitIcon, SkillIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { outfitsReady } from "./NgoaiTrangPage.tsx";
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

const NAMES = GAME_DATA.characters.map((c) => c.id);
/** Chỉ số hiện sẵn trên màn; đủ hết nằm trong bảng Chỉ số. */
const SHOWN: readonly SheetStat[] = [
  "hp",
  "atk",
  "armor",
  "might",
  "dodge",
  "crit",
  "regen",
  "critDmg",
  "moveSpeed",
  "cooldown",
];

/** Màn Tu sĩ (mục 1.8b, 2.7): hình, lực chiến, chỉ số; phần còn lại mở bằng nút. */
export function TuSiPage() {
  const player = usePlayer();
  const { items, error } = useInventory();
  const selected = useSelectedCharacter(player);
  // Tu sĩ chưa mở khóa chỉ xem được, không chọn được, nên nằm ở ?xem=<mã>.
  const [params, setParams] = useSearchParams();
  if (!player) return null;
  const isUnlocked = (id: string) => player.characters.some((x) => x.id === id && x.unlocked);
  const peek = params.get("xem");
  const c = GAME_DATA.characters.find(
    (x) => x.id === (peek && !isUnlocked(peek) && NAMES.includes(peek) ? peek : selected),
  );
  if (!c) return null;
  const show = (id: string) => {
    if (isUnlocked(id)) {
      selectCharacter(id);
      setParams({}, { replace: true });
    } else setParams({ xem: id }, { replace: true });
  };
  const turn = (step: number) => show(around(NAMES, c.id, step));

  return (
    <Screen split>
      {error ? <p className="m-0 text-lg leading-none text-[#f87171]">{error}</p> : null}
      {isUnlocked(c.id) ? (
        <Unlocked key={c.id} c={c} player={player} items={items} turn={turn} />
      ) : (
        <Locked key={c.id} c={c} player={player} turn={turn} onUnlocked={() => show(c.id)} />
      )}
    </Screen>
  );
}

/** Khung lớn: hình tu sĩ giữa hai nút chuyển người. */
function Portrait({
  c,
  dim = false,
  look = PLAIN_LOOK,
  corner,
  bar,
  turn,
  children,
}: {
  c: Character;
  dim?: boolean;
  look?: Look;
  /** Nút ở góc trên phải. */
  corner?: ReactNode;
  /** Thanh nằm sát đáy khung. */
  bar?: ReactNode;
  turn: (step: number) => void;
  children?: ReactNode;
}) {
  const { ref, zoom, big } = useSceneZoom<HTMLElement>(4);
  return (
    <section
      ref={ref}
      aria-label={c.name}
      className={`px-frame relative flex min-h-[210px] flex-1 items-center justify-between px-2 [--px-c:var(--color-gold)] ${STAGE} ${bar ? "pb-12" : ""}`}
      style={{
        ...homeStyle(c.id, zoom, "0a0d1466"),
        ...(big ? { backgroundPosition: "center bottom" } : {}),
      }}
    >
      <Arrow
        dir={-1}
        label="Tu sĩ trước"
        onClick={() => turn(-1)}
        className="[@media(max-height:700px)]:self-end [@media(max-height:700px)]:mb-3"
      />
      <div className="flex min-w-0 flex-col items-center gap-1 text-center leading-none">
        {/* Tên ở góc như màn Ngoại trang, để cánh và vũ khí dài không che chữ. */}
        <div className="absolute left-2.5 top-2 z-10 flex flex-col items-start gap-1 [text-shadow:2px_2px_0_#000,-1px_0_0_#000,0_-1px_0_#000]">
          <h1 className="m-0 text-[26px] font-normal leading-none text-gold">{c.name}</h1>
          <TierBadge c={c} />
          <span className="text-lg leading-none">
            <ElementTag id={characterCombatElement(c)} />
          </span>
        </div>
        <span
          className={`origin-bottom [@media(max-height:700px)]:scale-[.8] pad:scale-[1.667]! ${big ? "absolute left-1/2 -translate-x-1/2" : ""} ${dim ? "brightness-[.35] grayscale" : ""}`}
          // Khung lớn thì đứng đúng trên đài của cảnh.
          style={big ? { bottom: SCENE_FLOOR * zoom - 8 } : undefined}
        >
          <WornCharacter character={c.id} look={look} zoom={3} />
        </span>
        {children}
      </div>
      <Arrow
        dir={1}
        label="Tu sĩ sau"
        onClick={() => turn(1)}
        className="[@media(max-height:700px)]:self-end [@media(max-height:700px)]:mb-3"
      />
      {corner ? <div className="absolute right-1.5 top-1.5 grid w-[84px]">{corner}</div> : null}
      {bar ? <div className="absolute inset-x-1.5 bottom-1.5">{bar}</div> : null}
    </section>
  );
}

const TIER_COLOR = {
  pham: "text-muted",
  linh: "text-jade",
  dia: "text-qi",
  thien: "text-gold",
} as const;

function TierBadge({ c }: { c: Character }) {
  const t = CHARACTER_TIERS[c.tier];
  return (
    <p className={`m-0 text-center text-lg leading-none ${TIER_COLOR[c.tier]}`}>
      Bậc {t.name}
      {t.power > 0 ? ` · mạnh hơn ${t.power}%` : ""}
    </p>
  );
}

type Profile = "thien-phu" | "dao-tam" | "linh-can";
type Panel = "luc-chien" | "chi-so" | Profile;

const PROFILES: readonly { id: Profile; name: string }[] = [
  { id: "thien-phu", name: "Thiên phú" },
  { id: "dao-tam", name: "Đạo tâm" },
  { id: "linh-can", name: "Linh căn" },
];

function Unlocked({
  c,
  player,
  items,
  turn,
}: {
  c: Character;
  player: Player;
  items: ItemView[] | null;
  turn: (step: number) => void;
}) {
  const navigate = useNavigate();
  const [panel, setPanel] = useState<Panel | null>(null);
  const row = characterRow(player, c.id);
  const m = masteryView(c.id, row.masteryExp, row.meridians);
  const summary = useSheet(player, c.id, items);
  const sheet = summary?.sheet;
  const ups = summary?.upgrades.reduce((n, u) => n + (u.count > 0 ? 1 : 0), 0) ?? 0;
  const profile = PROFILES.find((p) => p.id === panel)?.id ?? null;
  const title =
    panel === "luc-chien"
      ? `Lực chiến ${sheet?.power.toLocaleString("vi-VN") ?? ""}`
      : panel === "chi-so"
        ? "Chỉ số"
        : `Hồ sơ ${c.name}`;

  return (
    <>
      <Portrait
        c={c}
        look={lookOf(c.id, row.wardrobe)}
        turn={turn}
        corner={
          <IconButton
            label="Ngoại trang"
            icon={<OutfitIcon item={outfitsOf(c.id)[0]?.robe.id ?? ""} />}
            badge={outfitsReady(player, row)}
            onClick={() => void navigate(`/tu-si/${c.id}/ngoai-trang`)}
          />
        }
        bar={
          <button
            type="button"
            aria-haspopup="dialog"
            disabled={!sheet}
            onClick={() => setPanel("luc-chien")}
            className="px-btn flex min-h-12 w-[calc(100%-4px)] items-baseline gap-2 whitespace-nowrap bg-panel px-3 pb-1 pt-2 text-left leading-none"
          >
            <span className="text-lg text-muted">Lực chiến</span>
            <span className="text-[28px] leading-none text-gold">
              {sheet ? sheet.power.toLocaleString("vi-VN") : "…"}
            </span>
            <span className={`ml-auto text-base ${ups > 0 ? "text-jade" : "text-muted"}`}>
              {ups > 0 ? `${ups} chỗ nâng được ›` : "Xem nguồn ›"}
            </span>
          </button>
        }
      />

      <button
        type="button"
        aria-label="Xem đủ chỉ số và nguồn của từng dòng"
        aria-haspopup="dialog"
        disabled={!sheet}
        onClick={() => setPanel("chi-so")}
        className="px-btn flex shrink-0 flex-col gap-1.5 bg-panel p-2 pb-2.5 text-text"
      >
        <span className="flex w-full items-center gap-2 text-lg leading-none">
          <span className="size-2 rotate-45 bg-gold" />
          <span className="text-gold">Chỉ số</span>
          <span className="h-0.5 flex-1 bg-[#36425a]" />
          <span className="text-base text-gold">Xem đủ {SHEET_STATS.length} ›</span>
        </span>
        <span className="grid w-full grid-cols-2 gap-x-3.5">
          {SHOWN.map((s) => (
            <span
              key={s}
              className="flex h-[26px] items-center gap-1 text-lg ngang:h-9 leading-none"
            >
              <SmallIcon icon={SHEET_STAT_INFO[s].icon} />
              <span className="flex-1 whitespace-nowrap text-left text-muted">
                {SHEET_STAT_INFO[s].name}
              </span>
              {sheet ? fmtSheet(s, sheet.values[s]) : "…"}
            </span>
          ))}
        </span>
      </button>

      <div className="grid shrink-0 grid-cols-5 gap-1.5">
        <IconButton
          label="Trang bị"
          icon={<ItemIcon item="thiet-kiem" />}
          onClick={() => void navigate("/hanh-trang")}
        />
        <IconButton
          label="Kinh mạch"
          icon={<ItemIcon item="ngoc-gian" />}
          badge={m.points}
          onClick={() => void navigate(`/tu-si/${c.id}/kinh-mach`)}
        />
        <IconButton
          label="Thiên phú"
          icon={<SkillIcon skill={c.startSkill} />}
          onClick={() => setPanel("thien-phu")}
        />
        <IconButton
          label="Đạo tâm"
          icon={<ItemIcon item="am-duong-boi" />}
          onClick={() => setPanel("dao-tam")}
        />
        <IconButton
          label="Linh căn"
          icon={<ItemIcon item="ngu-hanh-ky" />}
          onClick={() => setPanel("linh-can")}
        />
      </div>

      {/* Cột phải của màn ngang còn chỗ nên ghi luôn thần thông, hệ, thiên phú. */}
      <section
        aria-label="Giới thiệu"
        className="px-inset hidden min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 text-lg leading-tight ngang:flex"
      >
        <Intro c={c} />
      </section>

      <Modal open={panel !== null} title={title} onClose={() => setPanel(null)}>
        {profile ? (
          <div className="mb-3">
            <TabRow label="Hồ sơ" tabs={PROFILES} value={profile} onChange={setPanel} />
          </div>
        ) : null}
        {panel === "luc-chien" && summary ? (
          <LucChienTable {...summary} characterId={c.id} />
        ) : panel === "chi-so" && sheet ? (
          <Stats sheet={sheet} />
        ) : panel === "thien-phu" ? (
          <div className="flex flex-col gap-2 text-lg">
            <Intro c={c} />
            <div className="flex items-baseline justify-between">
              <span>Thông thạo cấp {m.level}</span>
              <span className="text-base text-muted">
                {m.nextSec === null ? "Tối đa" : `còn ${Math.ceil(m.nextSec / 60)} phút chơi`}
              </span>
            </div>
            <ProgressBar value={m.progress} label={`Thông thạo ${c.name}`} />
          </div>
        ) : panel === "dao-tam" ? (
          <DaoTamList characterId={c.id} done={row.daoTam} />
        ) : panel === "linh-can" ? (
          <div className="flex flex-col gap-3 text-lg">
            {row.spiritRoot ? null : <p className="m-0 text-muted">Chưa có linh căn.</p>}
            <RootView row={row} />
            {(row.spiritRoot?.elements.length ?? 0) > 1 ? <RootDetail row={row} /> : null}
            <RootAwakening row={row} />
            <RerollRoot row={row} />
          </div>
        ) : null}
      </Modal>
    </>
  );
}

/** Bảng chỉ số lúc vào trận; bấm một dòng để xem nó đến từ đâu. */
function Stats({ sheet }: { sheet: CharacterSheet }) {
  const [sel, setSel] = useState<SheetStat>("atk");
  const info = SHEET_STAT_INFO[sel];
  const parts = sheet.sources.filter((s) => s.values[sel] !== 0);
  const most = Math.max(...parts.map((p) => Math.abs(p.values[sel])), 0.0001);
  return (
    <div className="flex flex-col gap-2">
      <section aria-label="Chỉ số" className="px-frame grid grid-cols-2 gap-x-1 bg-panel p-1">
        {SHEET_STATS.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === sel}
            onClick={() => setSel(s)}
            className={`flex min-h-9 items-center gap-1.5 px-1.5 text-lg [@media(max-height:700px)]:min-h-7 ${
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
      <section aria-live="polite" className="px-inset min-h-[150px] p-2.5 text-lg leading-tight">
        <h2 className="m-0 flex justify-between text-xl font-normal text-gold">
          <span>{info.name}</span>
          <span>{fmtSheet(sel, sheet.values[sel])}</span>
        </h2>
        <p className="m-0 mb-1">{info.desc}</p>
        {parts.length === 0 ? (
          <p className="m-0 text-muted">Chưa có nguồn nào cộng chỉ số này.</p>
        ) : (
          parts.map((p) => (
            <p key={p.source} className="m-0 flex items-center gap-2">
              <span className="w-32 shrink-0 truncate text-muted">{SOURCE_NAME[p.source]}</span>
              <span aria-hidden className="h-2 min-w-0 flex-1 bg-ink">
                <span
                  className={`block h-full ${p.values[sel] < 0 ? "bg-[#ff8f85]" : "bg-gold"}`}
                  style={{ width: `${(Math.abs(p.values[sel]) / most) * 100}%` }}
                />
              </span>
              <span className="w-18 shrink-0 text-right">{fmtPart(sel, p.values[sel])}</span>
            </p>
          ))
        )}
      </section>
    </div>
  );
}

function Intro({ c }: { c: Character }) {
  const skill = GAME_DATA.activeSkills.find((s) => s.id === c.startSkill);
  const own = characterElement(c);
  const el = characterCombatElement(c);
  const foe = counterOf(el);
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
        <ElementTag id={el} />{" "}
        {el === own ? (
          <>
            <span className="text-muted">khắc</span> <ElementTag id={ELEMENT_COUNTERS[own]} />
            <span className="text-muted">, sợ</span> {foe ? <ElementTag id={foe} /> : null}
          </>
        ) : (
          <>
            {foe ? (
              <>
                <span className="text-muted">khắc lẫn nhau với</span> <ElementTag id={foe} />
              </>
            ) : null}
            <span className="text-muted">, hệ gốc</span> <ElementTag id={own} />
            <span className="text-muted">: linh căn và đồ có hệ tính theo hệ gốc</span>
          </>
        )}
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
  turn,
  onUnlocked,
}: {
  c: Character;
  player: Player;
  turn: (step: number) => void;
  onUnlocked: () => void;
}) {
  const { act } = useGame();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needs = characterNeeds(c, { realmLevel: highestRealm(player), ...player.records });
  const met = needs.every((n) => n.met);
  const unlock = () => {
    setBusy(true);
    setMsg(null);
    act(`/characters/${c.id}/unlock`)
      .then(onUnlocked)
      .catch((e: unknown) => {
        setMsg(errText(e));
        setBusy(false);
      });
  };
  return (
    <>
      <Portrait c={c} dim turn={turn}>
        <span className="flex items-center gap-1.5 text-lg text-muted [@media(max-height:700px)]:hidden">
          <PixelIcon name="lock" size={16} /> Chưa mở khóa
        </span>
      </Portrait>
      <Card className="flex shrink-0 flex-col gap-2 text-lg leading-tight">
        <Intro c={c} />
        <div>
          <span className="text-muted">Điều kiện mở khóa</span>
          <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
            {needs.map((n) => (
              <li key={n.text} className={n.met ? "text-jade" : ""}>
                <span aria-hidden>{n.met ? "✓" : "·"}</span> {n.text}
                {n.met ? <span className="sr-only"> (đã đạt)</span> : null}
              </li>
            ))}
          </ul>
        </div>
        {msg ? (
          <p role="alert" className="m-0 text-[#f87171]">
            {msg}
          </p>
        ) : null}
      </Card>
      <Button
        variant="primary"
        className="min-h-13 shrink-0"
        disabled={busy || !met}
        onClick={unlock}
      >
        {met ? "Mở khóa" : "Chưa đủ điều kiện"}
      </Button>
    </>
  );
}

/** Đạo tâm (mục 1.8b): 5 thử thách riêng, đã xong thì có dấu và danh hiệu. */
function DaoTamList({ characterId, done }: { characterId: string; done: readonly string[] }) {
  const list = GAME_DATA.daoTam.filter((d) => d.characterId === characterId);
  const titles = list
    .filter((d) => done.includes(d.id) && d.reward.title)
    .map((d) => d.reward.title);
  return (
    <div className="text-lg leading-tight">
      <p className="m-0 mb-2 text-muted">
        Hoàn thành {list.filter((d) => done.includes(d.id)).length}/{list.length}
      </p>
      {titles.length > 0 ? (
        <p className="m-0 mb-2">
          Danh hiệu: <span className="text-gold">{titles.join(", ")}</span>
        </p>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {list.map((d) => {
          const ok = done.includes(d.id);
          return (
            <li
              key={d.id}
              className={`px-frame px-2.5 py-2 ${ok ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"}`}
            >
              <span className="flex items-center justify-between gap-2 leading-none">
                <span className="text-xl text-gold">{d.name}</span>
                {ok ? (
                  <span className="flex items-center gap-1 text-base text-jade">
                    <PixelIcon name="check" size={16} /> xong
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-base">
                    <SmallIcon icon="ngo-dao" label="Ngộ đạo" /> {d.reward.insight}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-lg leading-tight">{d.desc}</span>
              <span className="block text-base leading-tight text-jade">
                {fmtStat(d.reward.stat.stat, d.reward.stat.value)}
                {d.reward.title ? `, danh hiệu "${d.reward.title}"` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
