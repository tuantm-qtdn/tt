import {
  type CustomRules,
  type DailyView,
  difficultyOf,
  difficultyUnlocked,
  GAME_DATA,
  modeRules,
  REALMS,
  type RunMode,
  ZONE_LADDER,
  setOfZone,
} from "@tt/shared";
import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSheet } from "../api/sheet.ts";
import { useStartRun } from "../api/start-run.ts";
import { readLastRun } from "../app/last-run.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { ElementTag, ZoneAffinity } from "../components/ui/Affinity.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { CharacterPicker } from "../components/ui/CharacterPicker.tsx";
import { LucChienBar } from "../components/ui/LucChien.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { StagePicker } from "../components/ui/StagePicker.tsx";
import { DoKhoPicker, playableLevel } from "./DoKhoPicker.tsx";
import { PetRow } from "./LinhSungPage.tsx";
import { MODES, rulesText, times } from "./mode-text.ts";
import { TamMa } from "./TamMa.tsx";
import { nextTowerZone, ThapPanel, towerRows } from "./ThapPanel.tsx";

/** Chọn giới và tu sĩ rồi bắt đầu trận (POST /runs). */
export function VaoTranPage() {
  const player = usePlayer();
  const { items } = useInventory();
  // Mở màn là có sẵn giới, độ khó, chế độ của trận trước.
  const [last] = useState(readLastRun);
  const [params] = useSearchParams();
  const zones = ZONE_LADDER;
  const [zoneId, setZoneId] = useState(
    zones.find((z) => z.id === last?.zoneId)?.id ?? zones[0]?.id ?? "",
  );
  const me = useSelectedRow(player);
  const characterId = me.id;
  const summary = useSheet(player, characterId, items);
  const { start: startRun, busy, error: startError } = useStartRun();
  const [dailyError, setDailyError] = useState<string | null>(null);
  const error = startError ?? dailyError;
  const [mode, setMode] = useState<RunMode>(
    // Leo xong một lượt thì quay lại đúng chế độ tháp.
    params.get("mode") === "leo-thap"
      ? "leo-thap"
      : !last || difficultyOf(last.mode)
        ? "thuong"
        : last.mode,
  );
  // Bậc độ khó đang xem ở Lịch luyện; đổi giới thì giữ nguyên nếu giới mới đã mở bậc đó.
  const [level, setLevel] = useState<RunMode>(
    last && difficultyOf(last.mode) ? last.mode : "thuong",
  );
  const [towerPick, setTowerPick] = useState<string | null>(null);
  const [daily, setDaily] = useState<DailyView | null>(null);
  const [custom, setCustom] = useState<CustomRules>(
    last?.custom ?? { hpMult: 1, speedMult: 1, densityMult: 1, durationSec: 600 },
  );

  useEffect(() => {
    if (mode !== "ngay" || daily) return;
    api<DailyView>("GET", "/daily")
      .then(setDaily)
      .catch((e: unknown) => setDailyError(e instanceof Error ? e.message : String(e)));
  }, [mode, daily]);

  if (!player) return null;
  const cleared = (id: string) =>
    player.zones.some((p) => p.zoneId === id && p.mode === "thuong" && p.cleared);
  const towerZone = towerPick ?? nextTowerZone(towerRows(player.zones));
  if (player.activeRun) return <Navigate to="/run" replace />;

  const runMode = mode === "thuong" ? level : mode;

  const start = () => {
    const body =
      mode === "ngay" && daily
        ? { zoneId: daily.zoneId, characterId: daily.characterId, mode }
        : mode === "leo-thap"
          ? { zoneId: towerZone, characterId, mode }
          : { zoneId, characterId, mode: runMode, ...(mode === "tu-tao" ? { custom } : {}) };
    void startRun(body);
  };

  const pickZone = (id: string) => {
    setZoneId(id);
    setLevel(playableLevel(level, id, player.zones));
  };
  const zone = zones.find((z) => z.id === zoneId);
  /** Giới sẽ vào, để so hệ với tu sĩ. */
  const target = mode === "leo-thap" ? zones.find((z) => z.id === towerZone) : zone;
  const lockOf = (z: (typeof zones)[number]): string | null =>
    me.realmLevel < z.unlockRealm ? `Mở ở ${REALMS[z.unlockRealm]?.name}` : null;
  const stages = zones.map((z) => ({
    zoneId: z.id,
    boss: z.boss.id,
    element: z.element,
    name: z.name,
    note: `Bậc ${z.tier}/${ZONE_LADDER.length} · ${mode === "vo-tan" ? "Không giới hạn giờ" : `${Math.round((mode === "tu-tao" ? custom.durationSec : z.durationSec) / 60)} phút`}${cleared(z.id) ? " · đã phá đảo" : ""}`,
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
        <ThapPanel
          zones={player.zones}
          characterId={characterId}
          value={towerZone}
          onChange={setTowerPick}
        />
      ) : (
        <StagePicker label="Giới" stages={stages} value={zoneId} onChange={pickZone}>
          {zone ? (
            <>
              <p className="m-0 text-muted">
                Boss {GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name}
              </p>
              <ZoneAffinity element={zone.element} characterId={characterId} />
              <p className="m-0">
                Rơi trang bị bộ {setOfZone(zone.id, GAME_DATA)?.name}
                {zone.element ? (
                  <>
                    , hiếm khi ra đồ hệ <ElementTag id={zone.element} />
                  </>
                ) : null}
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
        <section aria-label="Tu sĩ" className="px-frame flex flex-col gap-2 bg-panel p-2">
          <CharacterPicker player={player} against={target?.element} />
          <CharacterNote id={characterId} />
          {summary ? <LucChienBar {...summary} /> : null}
        </section>
      )}

      <PetRow
        pets={player.pets}
        characterId={mode === "ngay" ? (daily?.characterId ?? "") : characterId}
      />

      <div className="sticky -bottom-6 -mb-6 mt-auto flex flex-col gap-2 bg-ink pb-7 pt-2">
        <TamMa characterId={mode === "ngay" ? (daily?.characterId ?? "") : characterId} />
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

function CharacterNote({ id }: { id: string }) {
  const def = GAME_DATA.characters.find((c) => c.id === id);
  if (!def) return null;
  const skill = GAME_DATA.activeSkills.find((s) => s.id === def.startSkill);
  return (
    <p className="m-0 px-1 text-lg text-muted">
      {skill?.name} · {def.talentDesc}
    </p>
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
      {zone ? <ZoneAffinity element={zone.element} characterId={daily.characterId} /> : null}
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
  { key: "hpMult", label: "Máu yêu thú", min: 0.25, max: 5, step: 0.25, fmt: times },
  { key: "speedMult", label: "Tốc độ yêu thú", min: 0.5, max: 2, step: 0.1, fmt: times },
  { key: "densityMult", label: "Mật độ", min: 0.25, max: 5, step: 0.25, fmt: times },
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
