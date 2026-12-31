import {
  breakthroughTarget,
  characterRow,
  type CharacterRow,
  GAME_DATA,
  lookOf,
  nextGate,
  REALMS,
} from "@tt/shared";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { LivingCharacter } from "../components/ui/LivingCharacter.tsx";
import { LivingPet } from "../components/ui/LivingPet.tsx";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useStartRun } from "../api/start-run.ts";
import { nextRun } from "../app/last-run.ts";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../app/menu.ts";
import { type Todo, todosFor } from "../app/nen-lam.tsx";
import { useUnseen } from "../app/seen.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { skyAt, Weather } from "../components/ui/Fx.tsx";
import { ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import {
  coverZoom,
  FullScreen,
  homeStyle,
  SCENE_FLOOR,
  STAGE_FLUSH,
} from "../components/ui/Screen.tsx";
import { Badge } from "../components/ui/TabRow.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { DoKiepModal } from "./DoKiepPanel.tsx";
import { TamMa } from "./TamMa.tsx";
import { AccountBanner } from "./TaiKhoan.tsx";
import { carriedPets } from "./LinhSungPage.tsx";
import { modeName } from "./mode-text.ts";
import { RerollRoot, RootView } from "../components/ui/SpiritRoot.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn chính (mục 2.7): cảnh động phủ kín màn, lối tắt hai bên, tu vi và nút vào trận ở dưới. Không cuộn. */
export function DongPhuPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  if (!player) return null;
  return (
    <FullScreen split>
      <Hall player={player} me={me} />
      <div className="flex shrink-0 flex-col gap-2 bg-ink px-3 pb-5.5 pt-2 shadow-[0_-2px_var(--color-line)] ngang:min-h-0 ngang:flex-1 ngang:gap-3 ngang:pt-4 ngang:shadow-none">
        <AccountBanner />
        <RerollBar row={me} />
        <NenLam player={player} characterId={me.id} />
        <div className="contents ngang:mt-auto ngang:flex ngang:shrink-0 ngang:flex-col ngang:gap-3">
          <Cultivation player={player} />
          {player.activeRun ? <RunEntry player={player} /> : <QuickRun player={player} />}
        </div>
      </div>
    </FullScreen>
  );
}

/** Ảnh nền cao 112, tu sĩ đứng ở hàng 83 trên đài. */
const SCENE_H = 112;
const FLOOR = SCENE_FLOOR;

/** Cảnh phóng vừa chiều cao còn trống, theo nửa bước để pixel vẫn đều trên màn 2x; khung iPad thì phủ cả bề ngang. */
export const hallZoom = (height: number, width = 0): number =>
  width >= 500
    ? coverZoom(width, height, 3)
    : Math.min(6, Math.max(3, Math.ceil((height / SCENE_H) * 2) / 2));

function Hall({ player, me }: { player: Player; me: CharacterRow }) {
  const ref = useRef<HTMLDivElement>(null);
  const [{ zoom, width }, setSize] = useState({ zoom: 4, width: 390 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () =>
      setSize({ zoom: hallZoom(el.clientHeight, el.clientWidth), width: el.clientWidth });
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [left, right] = SHORTCUT_GROUPS;
  const waiting = useMemo(
    () => Object.fromEntries(SHORTCUTS.map((s) => [s.to, s.badge?.(player) ?? 0])),
    [player],
  );
  const counts = useUnseen(waiting, "/");
  return (
    <div
      ref={ref}
      className={`relative flex min-h-fit flex-1 flex-col overflow-hidden ${STAGE_FLUSH}`}
      style={{ ...homeStyle(me.id, zoom), backgroundPosition: "center bottom" }}
    >
      <Residents player={player} characterId={me.id} zoom={zoom} width={width} />
      <Weather name={skyAt(new Date().getHours())} />
      <div className="relative flex min-h-[352px] pad:p-4 flex-1 [@media(max-height:700px)]:min-h-[290px] [@media(max-height:660px)]:min-h-0 justify-between gap-2 px-2 pb-1 pt-2">
        <Rail group={left} counts={counts} />
        <Rail group={right} counts={counts}>
          <MenuButton count={counts["/huong-dan"] ?? 0} />
        </Rail>
      </div>
    </div>
  );
}

/** Linh căn chỉ đổi được trước trận đầu, nên chỉ hiện ở đây khi còn lượt; sau đó xem ở màn Tu sĩ. */
function RerollBar({ row }: { row: CharacterRow }) {
  if (!row.spiritRoot || row.spiritRoot.rerollsLeft <= 0) return null;
  return (
    <div className="flex items-center gap-2 text-base">
      <div className="min-w-0 flex-1">
        <RootView row={row} />
      </div>
      <RerollRoot key={row.id} row={row} compact />
    </div>
  );
}

/** Việc nên làm: một dòng cho việc đứng đầu, bấm để xem cả danh sách. */
function NenLam({ player, characterId }: { player: Player; characterId: string }) {
  const { items } = useInventory();
  const [open, setOpen] = useState(false);
  const todos = useMemo(
    () => (items ? todosFor(player, characterId, items) : []),
    [player, characterId, items],
  );
  const first = todos[0];
  if (!first) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="px-btn flex h-11 min-w-0 items-center gap-2 bg-panel px-2 pb-0.5 text-left text-lg leading-none ngang:hidden"
      >
        <span className="shrink-0 bg-gold px-1.5 py-1 text-base leading-none text-[#2b1d05]">
          Nên làm
        </span>
        <span className="min-w-0 flex-1 truncate">{first.name}</span>
        <span className="shrink-0 text-gold">
          {todos.length > 1 ? `${todos.length} việc ` : ""}›
        </span>
      </button>
      {/* Cột phải của màn ngang đủ chỗ cho cả danh sách. */}
      <section
        aria-label="Việc nên làm"
        className="hidden min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-0.5 ngang:flex"
      >
        <h2 className="m-0 text-2xl font-normal leading-none text-gold">Việc nên làm</h2>
        <TodoList todos={todos} />
      </section>
      <Modal open={open} title="Việc nên làm" onClose={() => setOpen(false)}>
        <TodoList todos={todos} onGo={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function TodoList({ todos, onGo }: { todos: readonly Todo[]; onGo?: () => void }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {todos.map((t) => (
        <li key={t.key} className="px-frame flex items-center gap-2.5 bg-panel px-2.5 py-2">
          {t.icon}
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-xl leading-tight">{t.name}</span>
            <span className="block text-base leading-tight text-jade">{t.note}</span>
          </span>
          <Link
            to={t.to}
            aria-label={`Tới ${t.name}`}
            onClick={onGo}
            className="px-btn grid h-11 w-14 shrink-0 place-items-center bg-jade pb-1 text-xl text-jade-ink no-underline [--px-c:#8ae6c4]"
          >
            Tới
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Chốc chốc tu sĩ luyện một chiêu; trả về số lần đã ra chiêu. */
function usePractice(): number {
  const [hit, setHit] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setHit((n) => n + 1), 5000 + Math.random() * 5000);
    return () => clearTimeout(t);
  }, [hit]);
  return hit;
}

/** Tu sĩ đang chọn đứng giữa động phủ, linh sủng sẽ theo vào trận đi lại quanh đó. */
function Residents({
  player,
  characterId,
  zoom,
  width,
}: {
  player: Player;
  characterId: string;
  zoom: number;
  width: number;
}) {
  const hit = usePractice();
  const size = 32 * zoom;
  // Chỉ khung iPad mới phóng quá 6; ở đó linh sủng to theo tu sĩ.
  const pet = zoom > 6 ? 4 : 3;
  const floor = FLOOR * zoom;
  const pets = carriedPets(player.pets, characterId);
  return (
    <>
      <span className="absolute" style={{ bottom: floor, left: `calc(50% - ${size / 2}px)` }}>
        <LivingCharacter
          character={characterId}
          look={lookOf(characterId, characterRow(player, characterId).wardrobe)}
          hit={hit}
          zoom={zoom}
        />
      </span>
      {/* Linh sủng đứng thấp hơn tức là gần người xem hơn, nên vẽ sau. */}
      {pets.map((p, i) => (
        <LivingPet
          key={p.id}
          pet={p.id}
          zoom={pet}
          owner={zoom}
          width={width}
          side={i === 0 ? 1 : -1}
          roam={pets.length === 1}
          bottom={floor - 14}
        />
      ))}
    </>
  );
}

const HOT =
  "px-btn relative flex h-[62px] w-[72px] [@media(max-height:700px)]:h-[54px] [@media(max-height:660px)]:h-[50px] flex-col items-center justify-center gap-0.5 bg-[#111722db] pb-0.5 text-base leading-none tracking-[-0.3px] text-text whitespace-nowrap no-underline";

/** Một cột lối tắt nổi trên cảnh, bên trái tu luyện, bên phải thông tin và Menu. */
function Rail({
  group,
  counts,
  children,
}: {
  group: (typeof SHORTCUT_GROUPS)[number];
  counts: Readonly<Record<string, number>>;
  children?: ReactNode;
}) {
  return (
    <nav
      aria-label={group.name}
      className="flex flex-col gap-1.5 [@media(max-height:660px)]:gap-0.5"
    >
      {SHORTCUTS.filter((s) => s.group === group.id).map((s) => {
        const count = counts[s.to] ?? 0;
        return (
          <Link
            key={s.to}
            to={s.to}
            aria-label={count > 0 ? `${s.name}, ${count} việc làm được` : s.name}
            className={HOT}
          >
            <ItemIcon item={s.icon} />
            {s.name}
            {count > 0 ? <Badge>{Math.min(99, count)}</Badge> : null}
          </Link>
        );
      })}
      {children}
    </nav>
  );
}

/** Các màn ít dùng gom vào một nút, để cột phải thoáng. */
function MenuButton({ count }: { count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={count > 0 ? `Menu, ${count} việc làm được` : "Menu"}
        onClick={() => setOpen(true)}
        className={HOT}
      >
        <ItemIcon item="banh-rang" />
        Menu
        {count > 0 ? <Badge>{count}</Badge> : null}
      </button>
      <Modal open={open} title="Menu" onClose={() => setOpen(false)}>
        <div className="grid grid-cols-3 gap-2">
          {SHORTCUTS.filter((s) => s.group === "menu").map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="px-btn flex h-28 flex-col items-center justify-center gap-1.5 bg-panel text-xl leading-none text-text no-underline"
            >
              <ItemIcon item={s.icon} zoom={2} />
              {s.name}
            </Link>
          ))}
        </div>
      </Modal>
    </>
  );
}

/** Một chạm là vào lại giới, độ khó của trận trước bằng tu sĩ đang chọn. */
function QuickRun({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  const { start, busy, error } = useStartRun();
  const next = nextRun(player, me.id);
  if (!next)
    return (
      <Link to="/vao-tran" className="contents">
        <Button variant="battle" className="min-h-14 text-2xl">
          Vào trận
        </Button>
      </Link>
    );
  const zone = GAME_DATA.zones.find((z) => z.id === next.zoneId)?.name;
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="battle"
        className="min-h-14 text-2xl leading-none"
        disabled={busy}
        onClick={() => void start(next)}
      >
        Đánh tiếp
        <span className="block text-base leading-none text-[#ffd9c2]">
          {next.mode === "leo-thap" ? "Leo tháp" : `${zone} · ${modeName(next.mode)}`}
        </span>
      </Button>
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#ff8f85]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Cảnh giới, thanh tu vi và kiếp kế tiếp; đủ tu vi thì nút Độ kiếp sáng lên, bấm để mở bảng. */
function Cultivation({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  // Nút "Đột phá ngay" ở tổng kết trận và bảng Việc nên làm dẫn tới /#do-kiep.
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (hash === "#do-kiep") setOpen(true);
  }, [hash]);
  const close = () => {
    setOpen(false);
    if (hash) void navigate("/", { replace: true });
  };
  const realm = REALMS[me.realmLevel];
  if (!realm) return null;
  const last = realm.expToNext === 0;
  const target = breakthroughTarget(me.realmLevel, me.cultivationExp, REALMS);
  const gate = target ?? nextGate(me.realmLevel, REALMS);
  return (
    <section aria-label="Tu vi" className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="m-0 flex items-baseline justify-between gap-2 leading-none">
            <span className="text-xl leading-none">
              <SmallIcon icon="tu-vi" /> Tu vi
            </span>
            <span className={`text-lg leading-none ${target ? "text-gold" : "text-muted"}`}>
              {fmt(me.cultivationExp)}
              {last ? "" : ` / ${fmt(realm.expToNext)}`}
            </span>
          </p>
          <ProgressBar
            value={last ? 1 : me.cultivationExp / realm.expToNext}
            label="Tu vi"
            color="var(--color-qi)"
          />
        </div>
        {gate ? (
          <Button
            variant={target ? "gold" : "secondary"}
            aria-haspopup="dialog"
            className="shrink-0 px-3! leading-none"
            onClick={() => setOpen(true)}
          >
            Độ kiếp
            <span className={`block text-base leading-none ${target ? "" : "text-muted"}`}>
              {gate.majorName}
            </span>
          </Button>
        ) : null}
      </div>
      <TamMa characterId={me.id} />
      <DoKiepModal
        key={me.id}
        open={open}
        onClose={close}
        characterId={me.id}
        realmLevel={me.realmLevel}
        cultivationExp={me.cultivationExp}
        stacks={player.stacks}
      />
    </section>
  );
}

function RunEntry({ player }: { player: Player }) {
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = player.activeRun;
  if (!run) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <Link to="/run" className="flex flex-1">
        <Button variant="battle" className="min-h-14 flex-1 text-2xl">
          Chơi tiếp trận dở
        </Button>
      </Link>
      <Button
        aria-label="Bỏ trận, tính như rút lui"
        className="leading-none"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          abandonRun(run.id)
            .then(() => refresh())
            .catch((e: unknown) => setError(errText(e)))
            .finally(() => setBusy(false));
        }}
      >
        Bỏ trận
        <span className="block text-base leading-none text-muted">như rút lui</span>
      </Button>
      {error ? <p className="m-0 w-full text-lg text-[#f87171]">{error}</p> : null}
    </div>
  );
}
