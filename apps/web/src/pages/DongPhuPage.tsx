import {
  breakthroughTarget,
  characterRow,
  type CharacterRow,
  GAME_DATA,
  lookOf,
  nextGate,
  REALMS,
} from "@tt/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useStartRun } from "../api/start-run.ts";
import { nextRun } from "../app/last-run.ts";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../app/menu.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { skyAt, Weather } from "../components/ui/Fx.tsx";
import { ItemIcon, PetIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { FullScreen, homeStyle } from "../components/ui/Screen.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { DoKiepPanel } from "./DoKiepPanel.tsx";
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
    <FullScreen>
      <Hall player={player} me={me} />
      <div className="flex shrink-0 flex-col gap-2 bg-ink px-3 pb-7 pt-2 shadow-[0_-2px_var(--color-line)]">
        <AccountBanner />
        <Cultivation player={player} />
        {player.activeRun ? <RunEntry player={player} /> : <QuickRun player={player} />}
      </div>
    </FullScreen>
  );
}

/** Ảnh nền cao 112, tu sĩ đứng ở hàng 83 trên đài. */
const SCENE_H = 112;
const FLOOR = SCENE_H - 83;

/** Cảnh phóng vừa chiều cao còn trống, theo nửa bước để pixel vẫn đều trên màn 2x. */
export const hallZoom = (height: number): number =>
  Math.min(6, Math.max(3, Math.ceil((height / SCENE_H) * 2) / 2));

function Hall({ player, me }: { player: Player; me: CharacterRow }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(4);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setZoom(hallZoom(el.clientHeight));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [left, right] = SHORTCUT_GROUPS;
  return (
    <div
      ref={ref}
      className="relative min-h-[330px] flex-1 overflow-hidden"
      style={{ ...homeStyle(me.id, zoom), backgroundPosition: "center bottom" }}
    >
      <Residents player={player} characterId={me.id} zoom={zoom} />
      <Weather name={skyAt(new Date().getHours())} />
      <Rail group={left} player={player} className="left-2" />
      <Rail group={right} player={player} className="right-2" />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-[#0a0d14cc] px-3 py-1.5 text-base">
        <div className="min-w-0 flex-1">
          <RootView row={me} />
        </div>
        <RerollRoot key={me.id} row={me} compact />
      </div>
    </div>
  );
}

/** Tu sĩ đang chọn ngồi giữa động phủ, cạnh linh sủng sẽ theo vào trận. */
function Residents({
  player,
  characterId,
  zoom,
}: {
  player: Player;
  characterId: string;
  zoom: number;
}) {
  const size = 32 * zoom;
  const floor = FLOOR * zoom;
  return (
    <>
      {carriedPets(player.pets, characterId).map((p, i) => (
        <span
          key={p.id}
          className="absolute"
          style={{ bottom: floor - 14, left: `calc(50% + ${i === 0 ? 34 : -34 - 102}px)` }}
        >
          <PetIcon pet={p.id} zoom={3} />
        </span>
      ))}
      <span className="absolute" style={{ bottom: floor, left: `calc(50% - ${size / 2}px)` }}>
        <WornCharacter
          character={characterId}
          look={lookOf(characterId, characterRow(player, characterId).wardrobe)}
          zoom={zoom}
        />
      </span>
    </>
  );
}

/** Một cột lối tắt nổi trên cảnh, bên trái tu luyện, bên phải thông tin và hệ thống. */
function Rail({
  group,
  player,
  className,
}: {
  group: (typeof SHORTCUT_GROUPS)[number];
  player: Player;
  className: string;
}) {
  return (
    <nav
      aria-label={group.name}
      className={`absolute bottom-[54px] top-1.5 flex w-[60px] flex-col gap-px ${className}`}
    >
      {SHORTCUTS.filter((s) => s.group === group.id).map((s) => {
        const count = s.badge?.(player) ?? 0;
        return (
          <Link
            key={s.to}
            to={s.to}
            aria-label={count > 0 ? `${s.name}, ${count} việc làm được` : s.name}
            className="px-btn relative flex max-h-[64px] min-h-11 flex-1 flex-col items-center justify-center bg-[#1a2130e0] text-sm leading-none tracking-[-0.5px] text-text whitespace-nowrap no-underline"
          >
            <ItemIcon item={s.icon} />
            {s.name}
            <Badge count={count} />
          </Link>
        );
      })}
    </nav>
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
        <Button variant="danger" className="min-h-14 text-2xl">
          Vào trận
        </Button>
      </Link>
    );
  const zone = GAME_DATA.zones.find((z) => z.id === next.zoneId)?.name;
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="danger"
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

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute -right-1 -top-1 min-w-5 bg-cinnabar px-1 text-center text-lg leading-5 text-[#fff4d6]">
      {count}
    </span>
  );
}

/** Cảnh giới, thanh tu vi và kiếp kế tiếp; đủ tu vi thì nút Độ kiếp sáng lên, bấm để mở bảng. */
function Cultivation({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  // Nút "Đột phá ngay" ở tổng kết trận dẫn tới /#do-kiep.
  const [open, setOpen] = useState(() => location.hash === "#do-kiep");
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
      <Modal open={open} title="Độ kiếp" onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-2">
          <DoKiepPanel
            key={me.id}
            characterId={me.id}
            realmLevel={me.realmLevel}
            cultivationExp={me.cultivationExp}
            stacks={player.stacks}
          />
        </div>
      </Modal>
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
        <Button variant="danger" className="min-h-14 flex-1 text-2xl">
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
