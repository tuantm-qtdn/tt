import {
  type ActiveRun,
  type CustomRules,
  type DailyView,
  GAME_DATA,
  modeRules,
  REALMS,
  type RunMode,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { useSelectedCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { clearRunLog } from "../game/run-store.ts";
import { MODES, rulesText } from "./mode-text.ts";
import { nextTowerZone, ThapPanel, towerRows } from "./ThapPanel.tsx";

/** Chọn giới và tu sĩ rồi bắt đầu trận (POST /runs). */
export function VaoTranPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const zones = GAME_DATA.zones;
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const unlocked = player?.characters.filter((c) => c.unlocked) ?? [];
  const [characterId, setCharacterId] = useState(useSelectedCharacter(player));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<RunMode>(
    // Leo xong một lượt thì quay lại đúng chế độ tháp.
    params.get("mode") === "leo-thap" ? "leo-thap" : "thuong",
  );
  const [towerPick, setTowerPick] = useState<string | null>(null);
  const [daily, setDaily] = useState<DailyView | null>(null);
  const [custom, setCustom] = useState<CustomRules>({
    hpMult: 1,
    speedMult: 1,
    densityMult: 1,
    durationSec: 600,
  });

  useEffect(() => {
    if (mode !== "ngay" || daily) return;
    api<DailyView>("GET", "/daily")
      .then(setDaily)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [mode, daily]);

  if (!player) return null;
  const cleared = (id: string) =>
    player.zones.some((p) => p.zoneId === id && p.mode === "thuong" && p.cleared);
  const towerZone = towerPick ?? nextTowerZone(towerRows(player.zones));
  if (player.activeRun) return <Navigate to="/run" replace />;

  const start = () => {
    setBusy(true);
    setError(null);
    const body =
      mode === "ngay" && daily
        ? { zoneId: daily.zoneId, characterId: daily.characterId, mode }
        : mode === "leo-thap"
          ? { zoneId: towerZone, characterId, mode }
          : { zoneId, characterId, mode, ...(mode === "tu-tao" ? { custom } : {}) };
    api<ActiveRun>("POST", "/runs", body)
      .then(async () => {
        await clearRunLog();
        await refresh();
        await navigate("/run");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex flex-col gap-4 p-5">
      <h1 className="m-0 text-3xl text-gold">Vào trận</h1>
      <section aria-label="Chế độ" className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m.id === mode}
              onClick={() => setMode(m.id)}
              className={`px-frame min-h-11 px-3 text-lg ${
                m.id === mode ? "bg-panel-2 text-gold [--px-c:var(--color-gold)]" : "bg-panel"
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
        <p className="m-0 text-lg text-muted">{MODES.find((m) => m.id === mode)?.desc}</p>
        {mode !== "ngay" && rulesText(modeRules(mode, custom)).length > 0 ? (
          <p className="m-0 text-lg text-gold">{rulesText(modeRules(mode, custom)).join(" · ")}</p>
        ) : null}
      </section>
      {mode === "ngay" ? <DailyCard daily={daily} /> : null}
      {mode === "tu-tao" ? <CustomForm value={custom} onChange={setCustom} /> : null}
      {mode === "leo-thap" ? (
        <ThapPanel zones={player.zones} value={towerZone} onChange={setTowerPick} />
      ) : null}
      <section
        className={`flex flex-col gap-2 ${mode === "ngay" || mode === "leo-thap" ? "hidden" : ""}`}
      >
        <h2 className="m-0 text-xl text-muted">Giới</h2>
        {zones.map((z) => {
          const open = player.realmLevel >= z.unlockRealm && (mode !== "tam-ma" || cleared(z.id));
          const progress = player.zones.find(
            (p) => p.zoneId === z.id && p.mode !== "leo-thap" && p.cleared,
          );
          return (
            <button
              key={z.id}
              type="button"
              disabled={!open}
              onClick={() => setZoneId(z.id)}
              className={`px-frame p-3 text-left text-xl disabled:opacity-50 ${
                z.id === zoneId ? "bg-panel-2 [--px-c:var(--color-jade)]" : "bg-panel"
              }`}
            >
              <span className="text-gold">{z.name}</span>{" "}
              <span className="text-muted">
                · {Math.round(z.durationSec / 60)} phút
                {player.realmLevel < z.unlockRealm
                  ? ` · mở ở ${REALMS[z.unlockRealm]?.name}`
                  : mode === "tam-ma" && !cleared(z.id)
                    ? " · cần phá đảo trước"
                    : ""}
                {progress?.cleared ? " · đã phá đảo" : ""}
              </span>
              {z.mechanicDesc ? (
                <span className="block text-lg text-muted">{z.mechanicDesc}</span>
              ) : null}
            </button>
          );
        })}
      </section>
      <section className={`flex flex-col gap-2 ${mode === "ngay" ? "hidden" : ""}`}>
        <h2 className="m-0 text-xl text-muted">Tu sĩ</h2>
        {unlocked.map((c) => {
          const def = GAME_DATA.characters.find((d) => d.id === c.id);
          if (!def) return null;
          const skill = GAME_DATA.activeSkills.find((s) => s.id === def.startSkill);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCharacterId(c.id)}
              className={`px-frame flex items-center gap-3 p-3 text-left text-lg ${
                c.id === characterId ? "bg-panel-2 [--px-c:var(--color-jade)]" : "bg-panel"
              }`}
            >
              <CharacterIcon character={def.id} zoom={2} />
              <span>
                <span className="text-xl text-gold">{def.name}</span>
                <span className="block text-muted">
                  {skill?.name} · {def.talentDesc}
                </span>
              </span>
            </button>
          );
        })}
      </section>
      {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
      <Button
        variant="primary"
        disabled={
          busy ||
          (mode === "ngay"
            ? !daily
            : mode === "leo-thap"
              ? !characterId
              : !zoneId ||
                !characterId ||
                (mode === "tam-ma" && !cleared(zoneId)) ||
                player.realmLevel < (zones.find((z) => z.id === zoneId)?.unlockRealm ?? 0))
        }
        onClick={start}
      >
        Bắt đầu
      </Button>
    </div>
  );
}

function DailyCard({ daily }: { daily: DailyView | null }) {
  if (!daily) return <Card className="text-lg text-muted">Đang bốc thử thách hôm nay…</Card>;
  const zone = GAME_DATA.zones.find((z) => z.id === daily.zoneId);
  const ch = GAME_DATA.characters.find((c) => c.id === daily.characterId);
  return (
    <Card className="flex flex-col gap-2 text-lg">
      <div className="flex items-center gap-3">
        <CharacterIcon character={daily.characterId} zoom={2} />
        <div>
          <div className="text-2xl text-gold">
            {zone?.name} · {ch?.name}
          </div>
          <div className="text-muted">Ngày {daily.date.split("-").reverse().join("/")}</div>
        </div>
      </div>
      <p className="m-0">
        {rulesText(daily.completed ? { ...daily.rules, rewardMult: 1 } : daily.rules).join(" · ")}
      </p>
      {daily.completed ? (
        <p className="m-0 text-jade">
          Hôm nay đã hoàn thành. Chơi lại vẫn được, thưởng như thường.
        </p>
      ) : null}
    </Card>
  );
}

const SLIDERS: readonly {
  key: keyof CustomRules;
  label: string;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
}[] = [
  { key: "hpMult", label: "Máu yêu thú", min: 0.25, max: 5, step: 0.25, fmt: (v) => `×${v}` },
  { key: "speedMult", label: "Tốc độ yêu thú", min: 0.5, max: 2, step: 0.1, fmt: (v) => `×${v}` },
  { key: "densityMult", label: "Mật độ", min: 0.25, max: 5, step: 0.25, fmt: (v) => `×${v}` },
  {
    key: "durationSec",
    label: "Thời lượng",
    min: 60,
    max: 1800,
    step: 60,
    fmt: (v) => `${v / 60} phút`,
  },
];

function CustomForm(props: { value: CustomRules; onChange: (v: CustomRules) => void }) {
  return (
    <Card className="flex flex-col gap-3 text-lg">
      {SLIDERS.map((s) => (
        <label key={s.key} className="flex flex-col gap-1">
          <span className="flex justify-between">
            <span>{s.label}</span>
            <span className="text-gold">{s.fmt(props.value[s.key])}</span>
          </span>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={props.value[s.key]}
            onChange={(e) =>
              props.onChange({
                ...props.value,
                [s.key]: Math.round(Number(e.target.value) * 100) / 100,
              })
            }
            className="min-h-11 accent-[var(--color-jade)]"
          />
        </label>
      ))}
    </Card>
  );
}
