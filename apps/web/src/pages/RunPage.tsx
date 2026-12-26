import {
  beastRealm,
  characterRow,
  EMPTY_WARDROBE,
  type Look,
  lookOf,
  outfitsOf,
  type ActiveRun,
  computeStats,
  GAME_DATA,
  maxLevelOf,
  PETS,
  type RunOutcome,
  type RunResult,
  TEMPOS,
  towerFloorNo,
  towerStage,
  combatElement,
} from "@tt/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { savedTempo, saveTempo } from "../app/tempo-choice.ts";
import { audio } from "../audio/audio.ts";
import { AudioToggles } from "../components/ui/AudioToggles.tsx";
import { BeastRealm } from "../components/ui/BeastRealm.tsx";
import { Button } from "../components/ui/Button.tsx";
import { enterWipe, EXIT_DARK_MS, EXIT_WIPE, Fx, preloadFx, Wipe } from "../components/ui/Fx.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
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
import { OwnedSkills, overSkill, useSkillPointer } from "./OwnedSkills.tsx";
import { PauseLoadout } from "./PauseLoadout.tsx";
import { RunSummary, type ServerSubmit } from "./RunSummary.tsx";

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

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
  const legendary = practiceSet(practiceCharacter())?.weapon.id ?? null;
  if (startSkills.length + techniques.length + pets.length === 0 && !legendary) return {};
  const stats = computeStats(
    { realmLevel: 0, buffs: [], techniques, pets, legendary, characterId: practiceCharacter() },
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

const FALL_MS = 900;

function RunScreen({ run }: { run: ActiveRun | null }) {
  const { refresh } = useGame();
  const player = usePlayer();
  const navigate = useNavigate();
  // Bảng thử nghiệm chỉ có khi chơi thử, vì lệnh dev làm trận không chạy lại được từ nhật ký.
  const showDev = !run && (import.meta.env.DEV || query().has("dev"));
  const zoneId = run?.zoneId ?? practiceZone();
  const characterId = run?.characterId ?? practiceCharacter();
  const zone = GAME_DATA.zones.find((z) => z.id === zoneId);
  const bossId = zone?.boss.id;
  const bossName = GAME_DATA.monsters.find((m) => m.id === bossId)?.name ?? "Boss";
  const floorNo = (floor: number) => towerFloorNo(towerStage(GAME_DATA.zones, zoneId), floor);
  const [server, setServer] = useState<ServerSubmit | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const bridgeRef = useRef(new RunBridge());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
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

  // Chờ tu sĩ ngã xuống xong mới mở bảng kết quả.
  useEffect(() => {
    if (!result) {
      setShowSummary(false);
      return;
    }
    const t = setTimeout(
      () => setShowSummary(true),
      (ended === "dead" ? FALL_MS : 0) + EXIT_DARK_MS,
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
    void Promise.all([import("../game/createGame.ts"), run ? loadRunLog() : null]).then(
      ([{ createRunGame }, saved]) => {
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
            };
            const world = new World(start);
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
      },
    );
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

  const opening = zone ? enterWipe(combatElement(zone), run?.mode) : null;
  useEffect(() => {
    if (opening) preloadFx(opening, "countdown", ...Object.values(EXIT_WIPE));
  }, [opening]);

  // Khép màn ngay trước khi bảng kết quả hiện, lúc màn tối hẳn.
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!result) {
      setClosing(false);
      return;
    }
    const t = setTimeout(() => setClosing(true), ended === "dead" ? FALL_MS : 0);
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
    if (inspect !== null) setInspect(id);
    else if (playing) {
      cmd()?.pause();
      setInspect(id);
    }
  });
  const closeInspect = () => {
    setInspect(null);
    cmd()?.resume();
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" {...handlers}>
      <div ref={host} className="absolute inset-0" />

      {hud ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-1 p-2 pt-[max(8px,var(--mep-tren))]">
          <ProgressBar value={hud.xp / hud.xpNext} label="Linh khí" color="var(--color-qi)" />
          <div className="flex items-center justify-between text-lg leading-none">
            <span className="text-gold">Cấp {hud.level}</span>
            <span className="text-2xl">
              {hud.tower ? `Tầng ${floorNo(hud.tower.floor)}` : fmtTime(hud.t)}
            </span>
            <span className="flex items-center gap-1 text-muted">
              <SmallIcon icon="stat-critDmg" label={hud.tower ? "Còn lại" : "Diệt"} />
              {hud.tower ? `còn ${hud.tower.left}` : hud.kills}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <SmallIcon icon="stat-hp" />
            <div className="w-28">
              <ProgressBar value={hud.hp / hud.maxHp} label="Sinh lực" color="#f87171" />
            </div>
          </div>
          {hud.boss !== null ? (
            <div className="mt-1">
              <span className="block pr-14 text-lg leading-tight text-[#c084fc]">
                {hud.tower?.boss === "elite"
                  ? "Tinh anh "
                  : hud.tower?.boss === "mid"
                    ? "Phân thân "
                    : ""}
                {zone ? <SmallIcon icon={`he-${combatElement(zone)}`} /> : null} {bossName} · pha{" "}
                {hud.bossPhase}
                {hud.tower ? null : (
                  <span className="block text-base leading-tight">
                    <BeastRealm realm={beastRealm(zoneId, run?.mode ?? "thuong", "boss")} />
                  </span>
                )}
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
          {hud.duel ? (
            <div>
              <span className="block pr-14 text-lg leading-tight text-[#f87171]">
                So tài · còn {Math.ceil(hud.duel.timeLeft)}s
              </span>
              <ProgressBar value={hud.duel.hp} label="Máu đối thủ" color="#f87171" />
            </div>
          ) : null}
          {!run ? <span className="text-base text-muted">Chơi thử, không lưu</span> : null}
          {showDev || query().has("dev") ? (
            <span className="text-base text-muted">
              {Math.round(hud.fps)} fps · {hud.alive} yêu thú · {hud.gems} linh khí
            </span>
          ) : null}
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
          className="pointer-events-none absolute right-2 top-[calc(7rem+var(--mep-tren))] flex justify-end opacity-90"
        >
          <Fx name="combo-counter" />
        </span>
      ) : null}

      {hud?.tower?.resting && !hud.status && !choosing ? (
        <p className="pointer-events-none absolute inset-x-6 top-1/3 m-0 text-center text-4xl text-gold [text-shadow:2px_2px_0_#000]">
          <span className="absolute inset-x-0 top-0 grid h-10 place-items-center overflow-visible">
            <Fx key={hud.tower.floor} name="quest-complete" zoom={2} className="absolute" />
          </span>
          <span className="relative">Tầng {floorNo(hud.tower.floor)}</span>
          <span className="block text-2xl text-text">
            {hud.tower.boss === "elite"
              ? "Boss tinh anh"
              : hud.tower.boss === "mid"
                ? "Boss"
                : `${hud.tower.left} yêu thú`}
          </span>
        </p>
      ) : null}

      {notice ? (
        <p className="px-frame pointer-events-none absolute inset-x-6 top-[calc(6rem+var(--mep-tren))] m-0 bg-panel/90 p-2 text-center text-xl text-gold">
          {notice}
        </p>
      ) : null}

      {hint && hud && !hud.status && !hud.paused && !choosing ? (
        <p className="px-frame pointer-events-none absolute inset-x-6 bottom-40 m-0 bg-panel/90 p-2 text-center text-xl">
          Chạm giữ và kéo để di chuyển.
          <span className="block text-muted">Thần thông tự đánh. Nhặt linh khí để lên cấp.</span>
        </p>
      ) : null}

      {levelUp && !hud?.status ? (
        <LevelUpPanel
          view={levelUp}
          zoneElement={zone ? combatElement(zone) : "moc"}
          onChoose={(i) => cmd()?.choose(i)}
          onReroll={() => cmd()?.reroll()}
          onBanish={(i) => cmd()?.banish(i)}
        />
      ) : null}

      {fortune && !levelUp && !hud?.status ? (
        <FortunePanel view={fortune} onChoose={(i) => cmd()?.chooseFortune(i)} />
      ) : null}

      {hud && !hud.status && !hud.paused && !choosing ? (
        // Góc dưới bên phải: vừa tầm ngón cái khi cầm máy dọc.
        <div className="absolute bottom-[max(12px,env(safe-area-inset-bottom))] right-2 flex flex-col gap-2">
          <TempoButton hud={hud} onPick={pickTempo} />
          <button
            type="button"
            aria-label="Tạm dừng"
            onClick={() => cmd()?.pause()}
            className="px-frame grid size-14 place-items-center bg-panel/80"
          >
            <PixelIcon name="pause" />
          </button>
        </div>
      ) : null}

      {hud?.paused && !hud.status && inspect === null ? (
        <Overlay title="Tạm dừng">
          <Button variant="primary" onClick={() => cmd()?.resume()}>
            Tiếp tục
          </Button>
          <PauseLoadout own={hud} />
          <AudioToggles />
          <Button onClick={() => setGuide(true)}>Hướng dẫn</Button>
          <RetreatButton onRetreat={() => cmd()?.retreat()} saved={run !== null} />
        </Overlay>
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

      {inspect !== null ? (
        <button
          type="button"
          aria-label="Đánh tiếp"
          onClick={(e) => {
            // Chạm sang ô khác thì đổi thông tin, chỗ còn lại thì đánh tiếp.
            if (!overSkill(e)) closeInspect();
          }}
          className="absolute inset-0 flex justify-center border-0 bg-black/50 pt-[calc(10rem+var(--mep-tren))] text-xl text-text"
        >
          Chạm để đánh tiếp
        </button>
      ) : null}
      {hud && (playing || inspect !== null) ? (
        <OwnedSkills
          hud={hud}
          shown={inspect ?? hover}
          effectOf={(id, level) => cmd()?.effectOf(id, level)}
        />
      ) : null}

      {showDev && hud && !hud.status && !hud.paused && !choosing ? (
        <div className="absolute inset-x-2 bottom-24 flex flex-wrap gap-1 text-base">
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

/** Bấm để đổi vòng ×1, ×1,5, ×2. Tới boss thì tốc độ về ×1 nên nút mờ đi. */
function TempoButton({ hud, onPick }: { hud: HudSnapshot; onPick: (i: number) => void }) {
  const label = `×${(TEMPOS[hud.tempo]?.rate ?? 1).toLocaleString("vi-VN")}`;
  return (
    <button
      type="button"
      aria-label={hud.tempoHeld ? "Tốc độ ×1 khi đánh boss" : `Tốc độ ${label}`}
      disabled={hud.tempoHeld}
      onClick={() => onPick((hud.tempo + 1) % TEMPOS.length)}
      className={`px-frame grid size-14 place-items-center bg-panel/80 text-2xl leading-none disabled:opacity-50 ${
        hud.tempo > 0 && !hud.tempoHeld ? "text-gold [--px-c:var(--color-gold)]" : "text-text"
      }`}
    >
      {hud.tempoHeld ? "×1" : label}
    </button>
  );
}

/** Rút lui là hết trận, nên hỏi lại một lần. Đóng bảng tạm dừng thì câu hỏi tự mất. */
function RetreatButton({ onRetreat, saved }: { onRetreat: () => void; saved: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button onClick={() => setAsking(true)}>Rút lui</Button>;
  return (
    <div
      ref={(el) => el?.scrollIntoView({ block: "nearest" })}
      role="alertdialog"
      aria-label="Rút lui khỏi trận?"
      className="flex flex-col gap-2"
    >
      <p className="m-0 text-lg leading-tight">
        Rút lui là hết trận này, không chơi tiếp được.
        {saved ? " Phần thưởng tính theo những gì đã đánh." : ""}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button autoFocus onClick={() => setAsking(false)}>
          Ở lại
        </Button>
        <Button variant="danger" onClick={onRetreat}>
          Rút lui
        </Button>
      </div>
    </div>
  );
}

function Overlay({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center-safe overflow-y-auto bg-black/60 p-4 pt-[calc(1rem+var(--mep-tren))]">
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
