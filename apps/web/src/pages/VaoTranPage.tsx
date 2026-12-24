import {
  type ActiveRun,
  type CustomRules,
  type DailyView,
  difficultyUnlocked,
  GAME_DATA,
  modeRules,
  REALMS,
  type RunMode,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { useGame, usePlayer } from "../api/game.tsx";
import { selectCharacter, useSelectedCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { StagePicker } from "../components/ui/StagePicker.tsx";
import { clearRunLog } from "../game/run-store.ts";
import { DoKhoPicker, playableLevel } from "./DoKhoPicker.tsx";
import { PetRow } from "./LinhSungPage.tsx";
import { MODES, rulesText } from "./mode-text.ts";
import { nextTowerZone, ThapPanel, towerRows } from "./ThapPanel.tsx";

/** Xếp theo cảnh giới mở để giới nhánh nằm cạnh giới chính cùng cảnh giới. */
const ZONES_BY_REALM = [...GAME_DATA.zones].sort((a, b) => a.unlockRealm - b.unlockRealm);

/** Chọn giới và tu sĩ rồi bắt đầu trận (POST /runs). */
export function VaoTranPage() {
  const player = usePlayer();
  const { refresh } = useGame();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const zones = ZONES_BY_REALM;
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? "");
  const unlocked = player?.characters.filter((c) => c.unlocked) ?? [];
  const characterId = useSelectedCharacter(player);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<RunMode>(
    // Leo xong một lượt thì quay lại đúng chế độ tháp.
    params.get("mode") === "leo-thap" ? "leo-thap" : "thuong",
  );
  // Bậc độ khó đang xem ở Lịch luyện; đổi giới thì giữ nguyên nếu giới mới đã mở bậc đó.
  const [level, setLevel] = useState<RunMode>("thuong");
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

  const runMode = mode === "thuong" ? level : mode;

  const start = () => {
    setBusy(true);
    setError(null);
    const body =
      mode === "ngay" && daily
        ? { zoneId: daily.zoneId, characterId: daily.characterId, mode }
        : mode === "leo-thap"
          ? { zoneId: towerZone, characterId, mode }
          : { zoneId, characterId, mode: runMode, ...(mode === "tu-tao" ? { custom } : {}) };
    api<ActiveRun>("POST", "/runs", body)
      .then(async () => {
        await clearRunLog();
        await refresh();
        await navigate("/run");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };

  const pickZone = (id: string) => {
    setZoneId(id);
    setLevel(playableLevel(level, id, player.zones));
  };
  const zone = zones.find((z) => z.id === zoneId);
  const lockOf = (z: (typeof zones)[number]): string | null =>
    player.realmLevel < z.unlockRealm ? `Mở ở ${REALMS[z.unlockRealm]?.name}` : null;
  const stages = zones.map((z) => ({
    zoneId: z.id,
    boss: z.boss.id,
    name: z.name,
    note: `${mode === "vo-tan" ? "Không giới hạn giờ" : `${Math.round((mode === "tu-tao" ? custom.durationSec : z.durationSec) / 60)} phút`}${cleared(z.id) ? " · đã phá đảo" : ""}`,
    done: cleared(z.id),
    locked: lockOf(z),
  }));
  const rules = mode === "ngay" ? [] : rulesText(modeRules(mode, custom));
  const ready =
    mode === "ngay"
      ? daily !== null
      : mode === "leo-thap"
        ? characterId !== "" &&
          towerRows(player.zones).some((r) => r.zoneId === towerZone && r.open)
        : characterId !== "" &&
          zone !== undefined &&
          lockOf(zone) === null &&
          difficultyUnlocked(runMode, zone.id, player.zones);

  return (
    <div className="flex min-h-full flex-col gap-3 p-3 pb-0">
      <h1 className="sr-only">Vào trận</h1>
      <section aria-label="Chế độ" className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m.id === mode}
              onClick={() => setMode(m.id)}
              className={`px-frame flex h-[62px] flex-col items-center justify-center whitespace-nowrap text-base leading-none ${
                m.id === mode ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel"
              }`}
            >
              <ItemIcon item={m.icon} />
              {m.name}
            </button>
          ))}
        </div>
        <p className="m-0 text-lg text-muted">{MODES.find((m) => m.id === mode)?.desc}</p>
        {rules.length > 0 ? <p className="m-0 text-lg text-gold">{rules.join(" · ")}</p> : null}
      </section>

      {mode === "ngay" ? (
        <DailyCard daily={daily} />
      ) : mode === "leo-thap" ? (
        <ThapPanel zones={player.zones} value={towerZone} onChange={setTowerPick} />
      ) : (
        <StagePicker label="Giới" stages={stages} value={zoneId} onChange={pickZone}>
          {zone ? (
            <>
              <p className="m-0 text-muted">
                Boss {GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name}
              </p>
              {zone.mechanicDesc ? <p className="m-0">{zone.mechanicDesc}</p> : null}
              {mode === "thuong" && lockOf(zone) === null ? (
                <DoKhoPicker
                  zones={player.zones}
                  zoneId={zone.id}
                  value={level}
                  onChange={setLevel}
                />
              ) : null}
            </>
          ) : null}
        </StagePicker>
      )}
      {mode === "tu-tao" ? <CustomForm value={custom} onChange={setCustom} /> : null}
      {mode === "ngay" ? null : (
        <CharacterPicker
          ids={unlocked.map((c) => c.id)}
          value={characterId}
          onChange={selectCharacter}
        />
      )}

      <PetRow
        pets={player.pets}
        characterId={mode === "ngay" ? (daily?.characterId ?? "") : characterId}
      />

      <div className="sticky -bottom-6 -mb-6 mt-auto flex flex-col gap-2 bg-ink pb-7 pt-2">
        {error ? (
          <p role="alert" className="m-0 text-lg text-[#ff8f85]">
            {error}
          </p>
        ) : null}
        <Button
          variant="danger"
          className="min-h-13 text-2xl"
          disabled={busy || !ready}
          onClick={start}
        >
          Bắt đầu
        </Button>
      </div>
    </div>
  );
}

/** Hàng tu sĩ đã mở khóa; chọn ở đây cũng là chọn cho màn Tu sĩ và Hành trang. */
function CharacterPicker(props: {
  ids: readonly string[];
  value: string;
  onChange: (id: string) => void;
}) {
  const def = GAME_DATA.characters.find((c) => c.id === props.value);
  const skill = GAME_DATA.activeSkills.find((s) => s.id === def?.startSkill);
  return (
    <section aria-label="Tu sĩ" className="px-frame flex flex-col gap-2 bg-panel p-2">
      <div className="grid grid-cols-5 gap-1.5">
        {props.ids.map((id) => (
          <button
            key={id}
            type="button"
            aria-label={GAME_DATA.characters.find((c) => c.id === id)?.name ?? id}
            aria-pressed={id === props.value}
            onClick={() => props.onChange(id)}
            className={`px-frame grid h-12 place-items-center ${
              id === props.value ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel-2"
            }`}
          >
            <CharacterIcon character={id} />
          </button>
        ))}
      </div>
      {def ? (
        <p className="m-0 px-1 text-lg">
          <span className="text-gold">{def.name}</span>
          <span className="text-muted">
            {" "}
            · {skill?.name} · {def.talentDesc}
          </span>
        </p>
      ) : null}
    </section>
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
