import { GAME_DATA, REALMS } from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { useStartRun } from "../api/start-run.ts";
import { nextRun } from "../app/last-run.ts";
import { SHORTCUT_GROUPS, SHORTCUTS } from "../app/menu.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Card } from "../components/ui/Card.tsx";
import { skyAt, Weather } from "../components/ui/Fx.tsx";
import { CharacterIcon, ItemIcon, PetIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { DoKiepPanel } from "./DoKiepPanel.tsx";
import { AccountBanner } from "./TaiKhoan.tsx";
import { HuongDanCard } from "./HuongDanPage.tsx";
import { carriedPets } from "./LinhSungPage.tsx";
import { modeName } from "./mode-text.ts";
import { RerollRoot, RootView } from "../components/ui/SpiritRoot.tsx";
import { assetUrl } from "../asset.ts";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn chính (mục 2.7): động phủ, tu vi và độ kiếp, lối tắt sang màn phụ, trận đang dở. */
export function DongPhuPage() {
  const player = usePlayer();
  const me = useSelectedRow(player);
  if (!player) return null;
  return (
    <div className="flex flex-col">
      <div
        className="relative h-[240px] shrink-0 bg-no-repeat"
        style={{
          backgroundImage: `url(${assetUrl("sprites/scene-dong-phu.png")})`,
          backgroundSize: "1536px 384px",
          backgroundPosition: "center -72px",
          imageRendering: "pixelated",
        }}
      >
        <Residents player={player} characterId={me.id} />
        <Weather name={skyAt(new Date().getHours())} />
        <nav aria-label="Hệ thống" className="absolute right-3 top-3 flex gap-2">
          {SHORTCUTS.filter((x) => x.group === "goc").map((x) => (
            <Link
              key={x.to}
              to={x.to}
              aria-label={x.name}
              title={x.name}
              className="px-btn grid size-11 place-items-center bg-panel"
            >
              <ItemIcon item={x.icon} />
            </Link>
          ))}
        </nav>
        <div className="absolute inset-x-0 bottom-0 bg-[#0a0d14cc] px-3 py-1.5 text-base">
          <RootView row={me} />
        </div>
      </div>
      <div className="flex flex-col gap-3 p-3">
        <AccountBanner />
        <RerollRoot key={me.id} row={me} />
        <HuongDanCard />
        <Cultivation player={player} />
        <QuickRun player={player} />
        {SHORTCUT_GROUPS.map((g) => (
          <ShortcutGroup key={g.id} group={g} player={player} />
        ))}
        <RunEntry player={player} />
      </div>
    </div>
  );
}

/** Chỗ đứng tính từ giữa banner, khớp với tấm đệm trong ảnh nền phóng 3 lần. */
const PET_SPOTS = ["left-[calc(50%+60px)]", "left-[calc(50%-162px)]"] as const;

/** Tu sĩ đang chọn ngồi giữa động phủ, cạnh linh sủng sẽ theo vào trận. */
function Residents({ player, characterId }: { player: Player; characterId: string }) {
  return (
    <>
      <span className="absolute left-[calc(50%-48px)] top-[105px]">
        <CharacterIcon character={characterId} zoom={3} />
      </span>
      {carriedPets(player.pets, characterId).map((p, i) => (
        <span key={p.id} className={`absolute top-[108px] ${PET_SPOTS[i] ?? ""}`}>
          <PetIcon pet={p.id} zoom={3} />
        </span>
      ))}
    </>
  );
}

function ShortcutGroup({
  group,
  player,
}: {
  group: (typeof SHORTCUT_GROUPS)[number];
  player: Player;
}) {
  const list = SHORTCUTS.filter((s) => s.group === group.id);
  return (
    <nav aria-label={group.name} className="flex flex-col gap-1.5">
      <h2 className="m-0 text-lg font-normal leading-none text-muted">{group.name}</h2>
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${Math.min(5, list.length)}, minmax(0, 1fr))` }}
      >
        {list.map((s) => {
          const count = s.badge?.(player) ?? 0;
          return (
            <Link
              key={s.to}
              to={s.to}
              aria-label={count > 0 ? `${s.name}, ${count} việc làm được` : s.name}
              className="px-btn relative flex min-h-[82px] flex-col items-center justify-center gap-1 bg-panel px-0.5 py-1.5 text-center text-base leading-none text-text no-underline"
            >
              <ItemIcon item={s.icon} zoom={1.5} />
              {s.name}
              <Badge count={count} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Một chạm là vào lại giới, độ khó của trận trước bằng tu sĩ đang chọn. */
function QuickRun({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  const { start, busy, error } = useStartRun();
  const next = nextRun(player, me.id);
  if (!next || player.activeRun) return null;
  const zone = GAME_DATA.zones.find((z) => z.id === next.zoneId)?.name;
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="danger"
        className="min-h-13"
        disabled={busy}
        onClick={() => void start(next)}
      >
        Đánh tiếp: {next.mode === "leo-thap" ? "Leo tháp" : `${zone} · ${modeName(next.mode)}`}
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

function Cultivation({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  const realm = REALMS[me.realmLevel];
  if (!realm) return null;
  const last = realm.expToNext === 0;
  const full = !last && me.cultivationExp >= realm.expToNext;
  return (
    <Card className="flex flex-col gap-2">
      <CharacterPicker player={player} />
      <ProgressBar
        value={last ? 1 : me.cultivationExp / realm.expToNext}
        label="Tu vi"
        color="var(--color-qi)"
      />
      <p className="m-0 text-lg text-muted">
        <SmallIcon icon="tu-vi" /> Tu vi {fmt(me.cultivationExp)}
        {last ? "" : ` / ${fmt(realm.expToNext)}`}
        {full ? " · đã tới bình cảnh" : ""}
      </p>
      <DoKiepPanel
        key={me.id}
        characterId={me.id}
        realmLevel={me.realmLevel}
        cultivationExp={me.cultivationExp}
        stacks={player.stacks}
      />
    </Card>
  );
}

function RunEntry({ player }: { player: Player }) {
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = player.activeRun;
  if (!run) return null;
  return (
    <Card className="flex flex-col gap-2">
      <p className="m-0 text-xl">Đang có một trận chưa xong.</p>
      <Link to="/run" className="contents">
        <Button variant="danger" className="w-full">
          Chơi tiếp
        </Button>
      </Link>
      <Button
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
        Bỏ trận (tính như rút lui)
      </Button>
      {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
    </Card>
  );
}
