import {
  BREAKTHROUGH_PILLS,
  type BreakthroughResult,
  breakthroughChance,
  breakthroughTarget,
  type GameState,
  nextGate,
  PET_EGG,
  QUALITIES,
  REALMS,
} from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { SHORTCUTS } from "../app/menu.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ItemIcon, PetIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { HuongDanCard } from "./HuongDanPage.tsx";
import { RootView } from "./GateScreens.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn chính (mục 2.7): động phủ, tu vi và đột phá, lối tắt sang màn phụ, trận đang dở. */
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
              {s.icon === PET_EGG ? (
                <PetIcon pet={s.icon} zoom={1.5} />
              ) : (
                <ItemIcon item={s.icon} zoom={1.5} />
              )}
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
  const { setState } = useGame();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const me = useSelectedRow(player);
  const realm = REALMS[me.realmLevel];
  if (!realm) return null;
  const target = breakthroughTarget(me.realmLevel, me.cultivationExp, REALMS);
  const gate = target ?? nextGate(me.realmLevel, REALMS);
  const pillId = gate?.breakthrough?.pill;
  const pillName = BREAKTHROUGH_PILLS.find((p) => p.id === pillId)?.name ?? "";
  const pills = player.stacks.filter((s) => s.code === pillId && s.qty > 0);
  const tier = (q: string) => QUALITIES.find((x) => x.id === q)?.tier ?? 0;
  const best = [...pills].sort((a, b) => tier(b.quality) - tier(a.quality))[0];
  const chance = target && best ? breakthroughChance(target, best.quality) : null;
  const heartDemon = player.buffs.find(
    (b) => b.code === "tam-ma" && (b.characterId ?? me.id) === me.id,
  );
  const last = realm.expToNext === 0;

  const doBreak = () => {
    setBusy(true);
    setMessage(null);
    api<{ result: BreakthroughResult; state: GameState }>("POST", "/cultivation/breakthrough", {
      characterId: me.id,
    })
      .then(({ result, state }) => {
        setState(state);
        setMessage(
          result.success
            ? `Đột phá thành công: ${REALMS[result.realmAfter]?.name}!`
            : `Đột phá thất bại, mất ${fmt(result.lostExp)} tu vi và bị Tâm ma trong trận tới.`,
        );
      })
      .catch((e: unknown) => setMessage(errText(e)))
      .finally(() => setBusy(false));
  };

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
        {target ? " · đã tới bình cảnh" : ""}
      </p>
      {target ? (
        <>
          <p className="m-0 text-lg">
            Đột phá {target.majorName}:{" "}
            {best ? (
              <>
                dùng {pillName} {QUALITIES.find((q) => q.id === best.quality)?.name} (còn{" "}
                {pills.reduce((a, s) => a + s.qty, 0)}), tỉ lệ{" "}
                <span className="text-gold">{Math.round((chance ?? 0) * 100)}%</span>
              </>
            ) : (
              <span className="text-muted">cần {pillName}, luyện ở mục Luyện đan</span>
            )}
          </p>
          <Button variant="gold" disabled={busy || !best} onClick={doBreak}>
            Đột phá
          </Button>
        </>
      ) : gate && pills.length > 0 ? (
        <p className="m-0 text-lg text-muted">
          Có sẵn {pillName} ×{pills.reduce((a, s) => a + s.qty, 0)} cho {gate.majorName}
        </p>
      ) : null}
      {heartDemon ? (
        <p className="m-0 text-lg text-[#f87171]">
          Tâm ma: {heartDemon.value}% sát thương trong {heartDemon.runsLeft} trận tới
        </p>
      ) : null}
      {message ? <p className="m-0 text-lg text-gold">{message}</p> : null}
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
