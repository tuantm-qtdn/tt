import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/Button.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { type HudSnapshot, type LevelUpView, RunBridge } from "../game/bridge.ts";
import type { RunResult } from "@tt/shared";
import { LevelUpPanel } from "./LevelUpPanel.tsx";
import { RunSummary } from "./RunSummary.tsx";

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Giai đoạn 1 chỉ có một giới và một tu sĩ; T13 thêm màn chọn. */
const ZONE = "thanh-van-son";
const CHARACTER = "kiem-tu";

/** Bảng thử nghiệm chỉ hiện ở bản dev hoặc khi thêm ?dev vào địa chỉ. */
const showDev = import.meta.env.DEV || new URLSearchParams(location.search).has("dev");

/** Màn trận /run: Phaser vẽ, React lo HUD và lớp phủ (mục 2.8). */
export function RunPage() {
  const host = useRef<HTMLDivElement>(null);
  const bridgeRef = useRef(new RunBridge());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [god, setGod] = useState(false);
  const [levelUp, setLevelUp] = useState<LevelUpView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const seed = `dev-${runKey}`;

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const bridge = bridgeRef.current;
    const offs = [
      bridge.onHud((s) => {
        setHud({ ...s });
        if (s.status) setResult((r) => r ?? bridge.commands?.result() ?? null);
      }),
      bridge.onLevelUp(setLevelUp),
      bridge.onNotice(setNotice),
    ];
    const off = () => offs.forEach((f) => f());
    let destroy: (() => void) | undefined;
    let cancelled = false;
    // Phaser nặng nên chỉ tải khi vào trận.
    void import("../game/createGame.ts").then(({ createRunGame }) => {
      if (cancelled || !host.current) return;
      destroy = createRunGame(
        host.current,
        { seed: `dev-${runKey}`, zoneId: ZONE, characterId: CHARACTER },
        bridge,
      );
    });
    return () => {
      cancelled = true;
      off();
      destroy?.();
      setHud(null);
      setLevelUp(null);
      setResult(null);
    };
  }, [runKey]);

  const cmd = () => bridgeRef.current.commands;

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none">
      <div ref={host} className="absolute inset-0" />

      {hud ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-1 p-2">
          <ProgressBar value={hud.xp / hud.xpNext} label="Linh khí" color="var(--color-qi)" />
          <div className="flex items-center justify-between text-lg leading-none">
            <span className="text-gold">Cấp {hud.level}</span>
            <span className="text-2xl">{fmtTime(hud.t)}</span>
            <span className="text-muted">Diệt {hud.kills}</span>
          </div>
          <div className="w-28">
            <ProgressBar value={hud.hp / hud.maxHp} label="Sinh lực" color="#f87171" />
          </div>
          {hud.boss !== null ? (
            <div className="mt-1">
              <span className="text-lg text-[#c084fc]">
                Thanh Vân Lão Thụ · pha {hud.bossPhase}
              </span>
              <ProgressBar value={hud.boss} label="Máu boss" color="#c084fc" />
            </div>
          ) : null}
          {hud.shrine ? (
            <span className="text-lg text-jade">
              Linh đàn: {hud.shrine.label} {Math.floor(hud.shrine.progress)}/
              {Math.floor(hud.shrine.goal)}
              {hud.shrine.timeLeft !== null ? ` · còn ${Math.ceil(hud.shrine.timeLeft)}s` : ""}
            </span>
          ) : null}
          {showDev ? (
            <span className="text-base text-muted">
              {Math.round(hud.fps)} fps · {hud.alive} yêu thú · {hud.gems} linh khí
            </span>
          ) : null}
        </div>
      ) : (
        <p className="absolute inset-0 m-0 grid place-items-center text-muted">Đang mở bí cảnh…</p>
      )}

      {notice ? (
        <p className="px-frame pointer-events-none absolute inset-x-6 top-24 m-0 bg-panel/90 p-2 text-center text-xl text-gold">
          {notice}
        </p>
      ) : null}

      {levelUp && !hud?.status ? (
        <LevelUpPanel
          view={levelUp}
          onChoose={(i) => cmd()?.choose(i)}
          onReroll={() => cmd()?.reroll()}
          onBanish={(i) => cmd()?.banish(i)}
        />
      ) : null}

      {hud && !hud.status && !hud.paused && !levelUp ? (
        <button
          type="button"
          aria-label="Tạm dừng"
          onClick={() => cmd()?.pause()}
          className="px-frame absolute right-2 top-14 h-11 w-11 bg-panel/80 text-xl"
        >
          II
        </button>
      ) : null}

      {hud?.paused && !hud.status ? (
        <Overlay title="Tạm dừng">
          <Button variant="primary" onClick={() => cmd()?.resume()}>
            Tiếp tục
          </Button>
          <Button onClick={() => cmd()?.retreat()}>Rút lui</Button>
        </Overlay>
      ) : null}

      {result ? (
        <RunSummary
          result={result}
          zoneId={ZONE}
          characterId={CHARACTER}
          seed={seed}
          onRestart={() => setRunKey((k) => k + 1)}
        />
      ) : null}

      {showDev && hud && !hud.status && !levelUp ? (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1 text-base">
          <DevButton onClick={() => cmd()?.dev.fill(400)}>400 yêu thú</DevButton>
          <DevButton onClick={() => cmd()?.dev.killAround(80)}>Diệt quanh</DevButton>
          <DevButton
            onClick={() => {
              cmd()?.dev.setGodMode(!god);
              setGod(!god);
            }}
          >
            {god ? "Tắt bất tử" : "Bất tử"}
          </DevButton>
          <DevButton onClick={() => cmd()?.dev.levelUp(5)}>Lên 5 cấp</DevButton>
          <DevButton onClick={() => cmd()?.dev.chest()}>Mở rương</DevButton>
          <DevButton onClick={() => cmd()?.dev.setSpeed(10)}>×10</DevButton>
          <DevButton onClick={() => cmd()?.dev.setSpeed(1)}>×1</DevButton>
        </div>
      ) : null}
    </div>
  );
}

function Overlay({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/60 p-6">
      <div className="px-frame flex w-full max-w-xs flex-col gap-3 bg-panel p-4">
        <h2 className="m-0 text-3xl text-gold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function DevButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="px-frame min-h-9 bg-panel/80 px-2 text-text">
      {children}
    </button>
  );
}
