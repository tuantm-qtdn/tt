import {
  BREAKTHROUGH_PILLS,
  type BreakthroughResult,
  breakthroughChance,
  breakthroughTarget,
  type GameState,
  nextGate,
  QUALITIES,
  REALMS,
} from "@tt/shared";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { abandonRun } from "./abandon.ts";
import { HuongDanCard } from "./HuongDanPage.tsx";
import { RootView } from "./GateScreens.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Màn chính (mục 2.7): cảnh giới, tu vi, đột phá, tài nguyên, vào trận. */
export function DongPhuPage() {
  const player = usePlayer();
  if (!player) return null;
  return (
    <div className="flex flex-col gap-4 p-5">
      <div
        aria-hidden="true"
        className="px-frame h-32 shrink-0 bg-center bg-no-repeat"
        style={{ backgroundImage: "url(/sprites/scene-dong-phu.png)", imageRendering: "pixelated" }}
      />
      <header>
        <h1 className="m-0 text-3xl text-gold">{player.name}</h1>
        <p className="m-0 text-lg">
          <RootView elements={player.spiritRoot.elements} />
        </p>
        <RerollRoot player={player} />
      </header>
      <Cultivation player={player} />
      <Wallet player={player} />
      <RunEntry player={player} />
      <HuongDanCard />
    </div>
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
  const realm = REALMS[player.realmLevel];
  if (!realm) return null;
  const target = breakthroughTarget(player.realmLevel, player.cultivationExp, REALMS);
  const gate = target ?? nextGate(player.realmLevel, REALMS);
  const pillId = gate?.breakthrough?.pill;
  const pillName = BREAKTHROUGH_PILLS.find((p) => p.id === pillId)?.name ?? "";
  const pills = player.stacks.filter((s) => s.code === pillId && s.qty > 0);
  const tier = (q: string) => QUALITIES.find((x) => x.id === q)?.tier ?? 0;
  const best = [...pills].sort((a, b) => tier(b.quality) - tier(a.quality))[0];
  const chance = target && best ? breakthroughChance(target, best.quality) : null;
  const heartDemon = player.buffs.find((b) => b.code === "tam-ma");
  const last = realm.expToNext === 0;

  const doBreak = () => {
    setBusy(true);
    setMessage(null);
    api<{ result: BreakthroughResult; state: GameState }>("POST", "/cultivation/breakthrough", {})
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
      <p className="m-0 text-2xl text-gold">{realm.name}</p>
      <ProgressBar
        value={last ? 1 : player.cultivationExp / realm.expToNext}
        label="Tu vi"
        color="var(--color-qi)"
      />
      <p className="m-0 text-lg text-muted">
        <SmallIcon icon="tu-vi" /> Tu vi {fmt(player.cultivationExp)}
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
              <span className="text-muted">cần {pillName}, luyện ở Luyện đan (tab Thêm)</span>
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

function Wallet({ player }: { player: Player }) {
  const c = player.currencies;
  return (
    <Card className="grid grid-cols-3 gap-2 text-center text-lg">
      <div>
        <div className="text-gold">
          <SmallIcon icon="linh-thach" /> {fmt(c["linh-thach"] ?? 0)}
        </div>
        <div className="text-muted">Linh thạch</div>
      </div>
      <div>
        <div>
          <SmallIcon icon="ngo-dao" /> {fmt(c["ngo-dao"] ?? 0)}
        </div>
        <div className="text-muted">Ngộ đạo</div>
      </div>
      <div>
        <div>
          <SmallIcon icon="tinh-thiet" /> {fmt(c["tinh-thiet"] ?? 0)}
        </div>
        <div className="text-muted">Tinh thiết</div>
      </div>
    </Card>
  );
}

function RunEntry({ player }: { player: Player }) {
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = player.activeRun;
  if (!run)
    return (
      <Link to="/vao-tran" className="contents">
        <Button variant="primary" className="w-full">
          Vào trận
        </Button>
      </Link>
    );
  return (
    <Card className="flex flex-col gap-2">
      <p className="m-0 text-xl">Đang có một trận chưa xong.</p>
      <Link to="/run" className="contents">
        <Button variant="primary" className="w-full">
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
