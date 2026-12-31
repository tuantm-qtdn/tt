import {
  characterRow,
  EMPTY_WARDROBE,
  type Look,
  lookOf,
  outfitsOf,
  type ActiveRun,
  type Fusion,
  TOWER,
  computeStats,
  GAME_DATA,
  ELEMENTS,
  maxLevelOf,
  modeRules,
  PETS,
  type RunOutcome,
  type RunResult,
  TEMPOS,
  towerPerks,
  combatElement,
} from "@tt/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { savedTempo, saveTempo } from "../app/tempo-choice.ts";
import { audio } from "../audio/audio.ts";
import { enterWipe, EXIT_DARK_MS, EXIT_WIPE, Fx, preloadFx, Wipe } from "../components/ui/Fx.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { LoadFailed } from "../components/ui/LoadFailed.tsx";
import { Waiting } from "../components/ui/Waiting.tsx";
import { type FortuneView, type HudSnapshot, type LevelUpView, RunBridge } from "../game/bridge.ts";
import { clearRunLog, loadRunLog, saveRunLog } from "../game/run-store.ts";
import type { RunSceneOptions } from "../game/RunScene.ts";
import { Cmd, newLog, Recorder, replay } from "../game/sim/replay.ts";
import { World } from "../game/sim/world.ts";
import { GUIDE, GuideSections } from "./huong-dan-noi-dung.tsx";
import { FortunePanel } from "./FortunePanel.tsx";
import { LevelUpPanel } from "./LevelUpPanel.tsx";
import { tempoText } from "./mode-text.ts";
import { PauseSheet, SkillSheet } from "./PauseLoadout.tsx";
import { AtFeet, fmtClock, HopKich, TranHud } from "./TranHud.tsx";
import { OwnedSkills, useSkillPointer } from "./OwnedSkills.tsx";
import { RunSummary, type ServerSubmit } from "./RunSummary.tsx";

/** Chơi thử (không lưu) vào thẳng giới đầu bằng tu sĩ đầu. */
const PRACTICE_ZONE = "thanh-van-son";
const PRACTICE_CHARACTER = "kiem-tu";
/** Chơi thử tu sĩ khác bằng &tusi=<mã tu sĩ>. */
const practiceCharacter = (): string =>
  GAME_DATA.characters.find((c) => c.id === query().get("tusi"))?.id ?? PRACTICE_CHARACTER;
/** &bo là mặc đủ bộ ngoại trang đầu của tu sĩ, &bo=2 là bộ thứ hai. */
const practiceSet = (id: string) =>
  query().has("bo") ? outfitsOf(id)[Number(query().get("bo") || 1) - 1] : undefined;
/** &hao=, &canh=, &vet= kèm mã là bật hào quang, cánh, vệt chân. */
const practiceLook = (id: string): Look => {
  const set = practiceSet(id);
  return lookOf(id, {
    ...EMPTY_WARDROBE,
    robe: set?.robe.id ?? null,
    weapon: set?.weapon.id ?? null,
    phantom: set?.phantoms[0].id ?? null,
    aura: query().get("hao"),
    wing: query().get("canh"),
    trail: query().get("vet"),
  });
};
/** Chơi thử giới khác bằng ?practice&gioi=<mã giới>. */
const practiceZone = (): string =>
  GAME_DATA.zones.find((z) => z.id === query().get("gioi"))?.id ?? PRACTICE_ZONE;
/**
 * Chơi thử xem thần thông bằng ?practice&chieu=<mã,mã>: có sẵn ở cấp tối đa từ đầu trận;
 * &quyen=<mã,mã> là lắp công pháp đó, &sung=<mã,mã> là mang linh sủng đó. */
const practiceStats = () => {
  const ids = query().get("chieu")?.split(",") ?? [];
  const startSkills = GAME_DATA.activeSkills
    .filter((s) => ids.includes(s.id))
    .map((s) => ({ id: s.id, level: maxLevelOf(s) }));
  const books = query().get("quyen")?.split(",") ?? [];
  const techniques = GAME_DATA.techniques
    .filter((t) => books.includes(t.id))
    .map((t) => ({ techniqueId: t.id, quality: "linh" as const, layer: 5 }));
  const petIds = query().get("sung")?.split(",") ?? [];
  const pets = PETS.filter((p) => petIds.includes(p.id)).map((p) => ({
    id: p.id,
    quality: "linh" as const,
    level: 1,
  }));
  // ?linhcan=kim,hoa: chơi thử có linh căn thức tỉnh.
  const roots = query().get("linhcan")?.split(",") ?? [];
  const spiritRoot = ELEMENTS.filter((e) => roots.includes(e.id)).map((e) => e.id);
  const legendary = practiceSet(practiceCharacter())?.weapon.id ?? null;
  if (startSkills.length + techniques.length + pets.length + spiritRoot.length === 0 && !legendary)
    return {};
  const stats = computeStats(
    {
      realmLevel: 0,
      buffs: [],
      techniques,
      pets,
      legendary,
      spiritRoot,
      characterId: practiceCharacter(),
    },
    GAME_DATA,
  );
  return { stats: { ...stats, startSkills: [...stats.startSkills, ...startSkills] } };
};
const DT = GAME_DATA.runRules.fixedStep;

/** Gợi ý điều khiển hiện mấy giây đầu của trận đầu tiên trên máy này. */
const HINT_KEY = "tt-goi-y-tran";
const HINT_SEC = 12;
const hintSeen = () => {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return true;
  }
};
const markHintSeen = () => {
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {
    // Trình duyệt chặn lưu trữ thì thôi, trận vẫn chơi được.
  }
};

const query = () => new URLSearchParams(location.search);

/**
 * Màn trận /run (mục 2.8). Có trận đang chơi trên server thì chơi trận đó: chỉ số và seed do
 * server cấp, nhật ký lưu IndexedDB để mở lại app chơi tiếp, hết trận gửi kết quả. Không có
 * (hoặc thêm ?practice) thì chơi thử, không lưu.
 */
export function RunPage() {
  const { status } = useGame();
  // Chốt trận lúc mở màn: hết trận thì server xóa activeRun, nhưng màn tổng kết phải ở lại.
  const [run, setRun] = useState<ActiveRun | null | undefined>(undefined);
  useEffect(() => {
    if (status.kind === "loading") return;
    if (run !== undefined) {
      // "Chơi lại ngay" tạo trận mới khi vẫn ở màn này.
      const next = status.kind === "ready" ? status.player?.activeRun : null;
      if (run && next && next.id !== run.id) setRun(next);
      return;
    }
    setRun(
      status.kind === "ready" && !query().has("practice")
        ? (status.player?.activeRun ?? null)
        : null,
    );
  }, [run, status]);
  if (run === undefined) return <Waiting text="Đang mở bí cảnh…" />;
  return <RunScreen key={run?.id} run={run} />;
}

/** Chờ trước khi khép màn: tu sĩ ngã xuống, hoặc boss ngã và thảo dược bay về. */
const END_HOLD_MS = { dead: 900, victory: 1300, retreat: 0 } as const;

function RunScreen({ run }: { run: ActiveRun | null }) {
  const { refresh } = useGame();
  const player = usePlayer();
  const navigate = useNavigate();
  // Bảng thử nghiệm chỉ có khi chơi thử, vì lệnh dev làm trận không chạy lại được từ nhật ký.
  const showDev = !run && (import.meta.env.DEV || query().has("dev"));
  const zoneId = run?.zoneId ?? practiceZone();
  const characterId = run?.characterId ?? practiceCharacter();
  const [server, setServer] = useState<ServerSubmit | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const bridgeRef = useRef(new RunBridge());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  // Lượt leo tháp đi qua nhiều giới, nên boss và hệ của giới lấy theo tầng đang đánh.
  const zone = GAME_DATA.zones.find((z) => z.id === (hud?.tower?.zoneId ?? zoneId));
  const [failed, setFailed] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [god, setGod] = useState(false);
  const [levelUp, setLevelUp] = useState<LevelUpView | null>(null);
  const [fortune, setFortune] = useState<FortuneView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [guide, setGuide] = useState(false);
  const [hint, setHint] = useState(() => !hintSeen());
  const seed = run?.seed ?? `dev-${runKey}`;

  const submit = useCallback(
    async (r: RunResult) => {
      if (!run) return;
      setServer({ kind: "sending" });
      try {
        const outcome = await api<RunOutcome>("POST", `/runs/${run.id}/finish`, { result: r });
        setServer({ kind: "done", outcome });
        await clearRunLog();
        void refresh();
      } catch (e) {
        setServer({ kind: "error", message: e instanceof Error ? e.message : String(e) });
      }
    },
    [run, refresh],
  );

  useEffect(() => {
    if (result && run) void submit(result);
  }, [result, run, submit]);

  const ended = hud?.status ?? null;
  const bossAlive = hud !== null && hud.boss !== null;
  useEffect(() => {
    if (ended) audio.music(ended === "victory" ? "thang" : "thua");
    else audio.music(bossAlive ? "boss" : "tran");
  }, [ended, bossAlive]);

  // Chờ tu sĩ hoặc boss ngã xuống xong mới mở bảng kết quả.
  useEffect(() => {
    if (!result) {
      setShowSummary(false);
      return;
    }
    const t = setTimeout(
      () => setShowSummary(true),
      (ended ? END_HOLD_MS[ended] : 0) + EXIT_DARK_MS,
    );
    return () => clearTimeout(t);
  }, [result, ended]);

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
      bridge.onFortune(setFortune),
      bridge.onNotice(setNotice),
    ];
    const off = () => offs.forEach((f) => f());
    let destroy: (() => void) | undefined;
    let cancelled = false;
    // Phaser nặng nên chỉ tải khi vào trận.
    void Promise.all([import("../game/createGame.ts"), run ? loadRunLog() : null])
      .then(([{ createRunGame }, saved]) => {
        if (cancelled || !host.current) return;
        const resume = run && saved?.runId === run.id ? saved : null;
        const opts: RunSceneOptions = {
          zoneId,
          characterId,
          look: run
            ? lookOf(characterId, characterRow(player ?? { characters: [] }, characterId).wardrobe)
            : practiceLook(characterId),
          prepare: (viewW, viewH) => {
            if (resume) return { world: replay(resume, DT), recorder: new Recorder(resume) };
            const start = {
              seed,
              zoneId,
              characterId,
              viewW,
              viewH,
              ...(run ? { stats: run.stats, rules: run.rules } : practiceStats()),
              // ?practice&thap: chơi thử tháp chưa nâng gì.
              ...(!run && query().has("thap")
                ? { rules: { ...modeRules("leo-thap"), perks: towerPerks([]) } }
                : {}),
            };
            const world = new World(start);
            // ?practice&thap&tang=98: vào thẳng tầng đó.
            const floor = Number(query().get("tang"));
            if (!run && world.floor && floor > 1) world.jumpToFloor(floor);
            const recorder = run ? new Recorder(newLog(run.id, start)) : null;
            const tempo = savedTempo();
            if (world.setTempo(tempo)) recorder?.cmd(0, Cmd.Tempo, tempo);
            return { world, recorder };
          },
          ...(run ? { persist: (log) => void saveRunLog(log) } : {}),
          herbDrops: run !== null && (run.rules?.rewardMult ?? 1) > 0,
          startPaused: resume !== null && resume.steps > 0,
        };
        destroy = createRunGame(host.current, opts, bridge);
      })
      .catch((e: unknown) => {
        console.error(e);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      off();
      destroy?.();
      setHud(null);
      setLevelUp(null);
      setFortune(null);
      setResult(null);
    };
  }, [runKey]);

  const entry = GAME_DATA.zones.find((z) => z.id === zoneId);
  const opening = entry ? enterWipe(combatElement(entry), run?.mode) : null;
  useEffect(() => {
    if (opening) preloadFx(opening, "countdown");
  }, [opening]);
  // Màn khép chỉ cần khi hết trận, nên để trận mở xong rồi mới tải.
  const started = hud !== null;
  useEffect(() => {
    if (started) preloadFx(...Object.values(EXIT_WIPE));
  }, [started]);

  // Khép màn ngay trước khi bảng kết quả hiện, lúc màn tối hẳn.
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!result) {
      setClosing(false);
      return;
    }
    const t = setTimeout(() => setClosing(true), ended ? END_HOLD_MS[ended] : 0);
    return () => clearTimeout(t);
  }, [result, ended]);

  // Mốc diệt yêu: mỗi trăm con lúc đầu, về sau mỗi năm trăm để khỏi hiện liên tục.
  const kills = hud?.kills ?? 0;
  const killMark = kills < 500 ? Math.floor(kills / 100) : 4 + Math.floor(kills / 500);
  const hintOver = hint && hud !== null && hud.t >= HINT_SEC;
  useEffect(() => {
    if (!hintOver) return;
    markHintSeen();
    setHint(false);
  }, [hintOver]);

  const cmd = () => bridgeRef.current.commands;
  const pickTempo = (i: number) => {
    const t = TEMPOS[i];
    if (!t) return;
    cmd()?.setTempo(i);
    saveTempo(i);
    setNotice(tempoText(t));
  };

  // Chạm một ô thần thông thì trận dừng để đọc; rê chuột chỉ hiện thông tin, trận vẫn chạy.
  const [inspect, setInspect] = useState<string | null>(null);
  const choosing = levelUp !== null || fortune !== null;
  const playing = hud !== null && !hud.status && !hud.paused && !choosing;
  const { hover, handlers } = useSkillPointer((id) => {
    if (!playing) return;
    cmd()?.pause();
    setInspect(id);
  });

  // Có thần thông hợp kích mới thì dừng trận một nhịp để người chơi thấy phần thưởng lớn này.
  const [fused, setFused] = useState<Fusion | null>(null);
  const known = useRef<Set<string> | null>(null);
  const activeIds = hud?.actives.map((s) => s.id).join();
  useEffect(() => {
    if (!hud) {
      known.current = null;
      setFused(null);
      return;
    }
    const before = known.current;
    const now = new Set(hud.actives.map((s) => s.id));
    known.current = now;
    const made = GAME_DATA.fusions.find((f) => now.has(f.result) && !before?.has(f.result));
    if (!before || !made || hud.status) return;
    cmd()?.pause();
    setFused(made);
  }, [activeIds]);
  const closeFused = () => {
    setFused(null);
    cmd()?.resume();
  };
  const closeInspect = () => {
    setInspect(null);
    cmd()?.resume();
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" {...handlers}>
      <div ref={host} className="absolute inset-0" />

      {hud ? (
        <>
          <TranHud
            hud={hud}
            zone={zone}
            mode={run?.mode ?? "thuong"}
            buttons={playing}
            onPause={() => cmd()?.pause()}
            onTempo={pickTempo}
          >
            {!run || query().has("dev") ? (
              <p className="m-0 px-2 pt-2 text-base leading-none text-muted">
                {run ? "" : "Chơi thử, không lưu "}
                {showDev || query().has("dev")
                  ? `${Math.round(hud.fps)} fps · ${hud.alive} yêu thú · ${hud.gems} linh khí`
                  : ""}
              </p>
            ) : null}
          </TranHud>
          {playing ? <AtFeet hud={hud} /> : null}
        </>
      ) : failed ? (
        <div className="absolute inset-0">
          <LoadFailed {...(run ? { note: "Trận vẫn được giữ, tải lại là vào tiếp." } : {})} />
        </div>
      ) : (
        <p className="absolute inset-0 m-0 grid place-items-center text-muted">Đang mở bí cảnh…</p>
      )}

      {hud && opening ? <Wipe key={runKey} name={opening} /> : null}
      {hud && hud.t < 3 && !hud.tower && !hud.paused ? (
        <span className="pointer-events-none absolute inset-x-0 top-1/4 flex justify-center">
          <Fx name="countdown" />
        </span>
      ) : null}
      {killMark > 0 && !hud?.status ? (
        <span
          key={killMark}
          className="pointer-events-none absolute right-2 top-[calc(8rem+var(--mep-tren))] flex justify-end opacity-90"
        >
          <Fx name="combo-counter" />
        </span>
      ) : null}

      {hud?.tower?.resting && !hud.status && !choosing ? (
        <p className="pointer-events-none absolute inset-x-6 pad:mx-auto pad:max-w-[600px] top-1/3 m-0 text-center text-4xl text-gold [text-shadow:2px_2px_0_#000]">
          <span className="absolute inset-x-0 top-0 grid h-10 place-items-center overflow-visible">
            <Fx key={hud.tower.floor} name="quest-complete" zoom={2} className="absolute" />
          </span>
          <span className="relative">Tầng {hud.tower.no}</span>
          {hud.tower.floor === 1 && zone ? (
            <span className="block text-3xl text-[#c9a6ff]">
              Trọng {zone.tier} · {zone.name}
            </span>
          ) : null}
          <span className="block text-2xl text-text">
            {hud.tower.boss === "elite"
              ? "Boss tinh anh"
              : hud.tower.boss === "mid"
                ? "Boss"
                : `${hud.tower.left} yêu thú`}
          </span>
          <span className="mt-4 flex gap-1">
            {Array.from({ length: TOWER.floors }, (_, i) => {
              const at = (hud.tower?.floor ?? 1) - 1;
              return (
                <span
                  key={i}
                  className={`grid h-8 min-w-0 flex-1 place-items-center text-lg leading-none [text-shadow:none] ${
                    i < at
                      ? "bg-[#1d4a3c] text-jade"
                      : i === at
                        ? "bg-on text-gold shadow-[inset_0_0_0_2px_var(--color-gold)]"
                        : "bg-panel-2 text-muted"
                  }`}
                >
                  {(hud.tower?.no ?? 1) - at + i}
                </span>
              );
            })}
          </span>
        </p>
      ) : null}

      {notice ? (
        <p className="px-frame pointer-events-none absolute inset-x-6 pad:mx-auto pad:max-w-[480px] top-[calc(11rem+var(--mep-tren))] m-0 bg-panel/90 p-2 text-center text-xl text-gold">
          {notice}
        </p>
      ) : null}

      {hint && hud && !hud.status && !hud.paused && !choosing ? (
        <p className="px-frame pointer-events-none absolute inset-x-6 bottom-36 pad:mx-auto pad:max-w-[480px] m-0 bg-panel/90 p-2 text-center text-xl">
          Chạm giữ và kéo để di chuyển.
          <span className="block text-muted">Thần thông tự đánh. Nhặt linh khí để lên cấp.</span>
        </p>
      ) : null}

      {levelUp && !hud?.status ? (
        <LevelUpPanel
          view={levelUp}
          own={hud ?? { level: 1, actives: [], slots: [], passives: [] }}
          zoneElement={zone ? combatElement(zone) : "moc"}
          onChoose={(i) => cmd()?.choose(i)}
          onReroll={() => cmd()?.reroll()}
          onBanish={(i) => cmd()?.banish(i)}
        />
      ) : null}

      {fortune && !levelUp && !hud?.status ? (
        <FortunePanel view={fortune} onChoose={(i) => cmd()?.chooseFortune(i)} />
      ) : null}

      {fused && hud && !hud.status ? <HopKich fusion={fused} onDone={closeFused} /> : null}

      {hud && !hud.status ? (
        <PauseSheet
          key={`dung-${runKey}`}
          hud={hud}
          open={hud.paused && inspect === null && !fused && !choosing}
          title={`Tạm dừng · ${hud.tower ? `tầng ${hud.tower.no}` : fmtClock(hud.t)}`}
          dealt={cmd()?.dealt() ?? {}}
          stats={cmd()?.stats() ?? {}}
          saved={run !== null}
          onResume={() => cmd()?.resume()}
          onRetreat={() => cmd()?.retreat()}
          onInspect={setInspect}
          onGuide={() => setGuide(true)}
        />
      ) : null}

      <Modal open={guide} title="Hướng dẫn" onClose={() => setGuide(false)}>
        <GuideSections sections={GUIDE.filter((s) => s.inRun)} />
      </Modal>

      {result && closing && ended ? <Wipe name={EXIT_WIPE[ended]} /> : null}

      {result && showSummary ? (
        <RunSummary
          result={result}
          zoneId={zoneId}
          characterId={characterId}
          seed={seed}
          rules={run?.rules}
          server={server}
          onRetry={() => void submit(result)}
          onRestart={() =>
            run
              ? void navigate(run.mode === "leo-thap" ? "/vao-tran?mode=leo-thap" : "/vao-tran")
              : setRunKey((k) => k + 1)
          }
        />
      ) : null}

      {hud && !hud.status && inspect !== null ? (
        <SkillSheet
          id={inspect}
          hud={hud}
          effect={cmd()?.effectOf(
            inspect,
            [...hud.actives, ...hud.passives].find((x) => x.id === inspect)?.level ?? 1,
          )}
          dealt={cmd()?.dealt() ?? {}}
          zoneElement={zone ? combatElement(zone) : "moc"}
          onPick={setInspect}
          onClose={closeInspect}
        />
      ) : null}
      {hud && !hud.status && !choosing && !fused ? (
        <OwnedSkills
          hud={hud}
          shown={playing ? hover : null}
          effectOf={(id, level) => cmd()?.effectOf(id, level)}
        />
      ) : null}

      {showDev && hud && !hud.status && !hud.paused && !choosing ? (
        <div className="absolute inset-x-2 bottom-36 flex flex-wrap gap-1 text-base">
          <DevButton onClick={() => cmd()?.dev.fill(400)}>400 yêu thú</DevButton>
          <DevButton onClick={() => cmd()?.dev.killAround(160)}>Diệt quanh</DevButton>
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
          <DevButton onClick={() => cmd()?.dev.fortune()}>Kỳ ngộ</DevButton>
          <DevButton onClick={() => cmd()?.dev.setSpeed(10)}>×10</DevButton>
          <DevButton onClick={() => cmd()?.dev.setSpeed(1)}>×1</DevButton>
        </div>
      ) : null}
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
