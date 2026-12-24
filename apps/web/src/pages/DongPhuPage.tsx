import { type GameState, REALMS } from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { SHORTCUTS } from "../app/menu.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { DoKiepPanel } from "./DoKiepPanel.tsx";
import { AccountBanner } from "./TaiKhoan.tsx";
import { HuongDanCard } from "./HuongDanPage.tsx";
import { RootView } from "./GateScreens.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn chính (mục 2.7): động phủ, tu vi và độ kiếp, lối tắt sang màn phụ, trận đang dở. */
export function DongPhuPage() {
  const player = usePlayer();
  if (!player) return null;
  return (
    <div className="flex flex-col">
      <div
        className="relative h-[240px] shrink-0 bg-no-repeat"
        style={{
          backgroundImage: "url(/sprites/scene-dong-phu.png)",
          backgroundSize: "1536px 384px",
          backgroundPosition: "center -72px",
          imageRendering: "pixelated",
        }}
      >
        <p className="absolute inset-x-0 bottom-0 m-0 bg-[#0a0d14cc] px-3 py-1.5 text-base">
          <RootView elements={player.spiritRoot.elements} />
        </p>
      </div>
      <div className="flex flex-col gap-3 p-3">
        <AccountBanner />
        <RerollRoot player={player} />
        <HuongDanCard />
        <Cultivation player={player} />
        <nav aria-label="Lối tắt" className="grid grid-cols-3 gap-2">
          {SHORTCUTS.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="px-btn relative flex h-[86px] flex-col items-center justify-center gap-1 whitespace-nowrap bg-panel text-base leading-none text-text no-underline"
            >
              <ItemIcon item={s.icon} zoom={1.5} />
              {s.name}
              <Badge count={s.badge?.(player) ?? 0} />
            </Link>
          ))}
        </nav>
        <RunEntry player={player} />
      </div>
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

function RerollRoot({ player }: { player: Player }) {
  const { setState } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Chỉ roll lại được trước trận đầu tiên.
  if (player.spiritRoot.rerollsLeft <= 0 || player.zones.length > 0 || player.activeRun)
    return null;
  return (
    <div className="mt-1 flex items-center gap-2">
      <Button
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setError(null);
          api<GameState>("POST", "/player/spirit-root/reroll")
            .then(setState)
            .catch((e: unknown) => setError(errText(e)))
            .finally(() => setBusy(false));
        }}
      >
        Roll lại linh căn ({player.spiritRoot.rerollsLeft})
      </Button>
      {error ? <span className="text-lg text-[#f87171]">{error}</span> : null}
    </div>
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
        buffs={player.buffs.filter((b) => (b.characterId ?? me.id) === me.id)}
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
