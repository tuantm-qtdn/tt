import {
  beastRealm,
  type CustomRules,
  type DailyView,
  difficultyOf,
  difficultyUnlocked,
  GAME_DATA,
  modeRules,
  plainGearOfZone,
  type RunMode,
  ZONE_LADDER,
  runRank,
  zoneBefore,
  zoneUnlocked,
  setOfZone,
  setPieces,
  towerFloorNo,
  bossElements,
  combatElement,
  endlessBossElements,
  MAX_BOSS_ELEMENTS,
} from "@tt/shared";
import { type ReactNode, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { usePlayer } from "../api/game.tsx";
import { useInventory } from "../api/inventory.ts";
import { useSheet } from "../api/sheet.ts";
import { useStartRun } from "../api/start-run.ts";
import { readLastRun } from "../app/last-run.ts";
import { useSelectedRow } from "../app/selected-character.ts";
import { shortNumber } from "../app/short-number.ts";
import { BossElements, ElementTag, Matchup, ZoneAffinity } from "../components/ui/Affinity.tsx";
import { BeastRealm } from "../components/ui/BeastRealm.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { DoiTuSi } from "../components/ui/DoiTuSi.tsx";
import { LucChienTable } from "../components/ui/LucChien.tsx";
import { Section, SubScreen } from "../components/ui/Kit.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { InfoButton } from "../components/ui/Screen.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { StageCard, StagePicker } from "../components/ui/StagePicker.tsx";
import { DoKhoList, DoKhoPicker, levelLock, playableLevel } from "./DoKhoPicker.tsx";
import { fmtDuration } from "./KyLucPage.tsx";
import { PetRow } from "./LinhSungPage.tsx";
import { MODES, rulesText, times } from "./mode-text.ts";
import { TamMa } from "./TamMa.tsx";
import { nextTowerZone, ThapPanel, towerRows } from "./ThapPanel.tsx";

const nameOf = (id: string) => GAME_DATA.monsters.find((m) => m.id === id)?.name ?? id;
const names = (ids: readonly string[]) => [...new Set(ids)].map(nameOf).join(", ");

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
  // Tải sẵn phần vẽ trận trong lúc chọn giới; hỏng thì màn trận tự báo.
  useEffect(() => {
    import("../game/createGame.ts").catch(() => undefined);
  }, []);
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
  const [panel, setPanel] = useState<"tu-si" | "luc-chien" | null>(null);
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
    zoneUnlocked(z.id, player.zones) ? null : `Phá đảo ${zoneBefore(z.id)?.name} để mở`;
  const stages = zones.map((z) => ({
    zoneId: z.id,
    boss: z.boss.id,
    element: combatElement(z),
    name: z.name,
    done: cleared(z.id),
    locked: lockOf(z),
  }));
  /** Bậc trận đang chọn, mốc rơi mảnh và nhận pháp tướng ở Ngoại trang. */
  const rank = zone ? runRank(runMode, zone.tier) : null;
  const rules = mode === "ngay" ? [] : rulesText(modeRules(mode, custom));
  const towerOpen = towerRows(player.zones).some((r) => r.zoneId === towerZone && r.open);
  /** Bậc đang xem còn khóa thì nút Bắt đầu ghi luôn cách mở. */
  const lock =
    mode === "thuong" && zone && lockOf(zone) === null
      ? levelLock(level, zone.id, player.zones)
      : null;
  const ready =
    mode === "ngay"
      ? daily !== null
      : mode === "leo-thap"
        ? towerOpen
        : zone !== undefined &&
          lockOf(zone) === null &&
          difficultyUnlocked(runMode, zone.id, player.zones);
  const minutes = Math.round(
    (mode === "tu-tao" ? custom.durationSec : (zone?.durationSec ?? 0)) / 60,
  );
  const zoneSet = zone ? setOfZone(zone.id, GAME_DATA) : null;
  const drops = zone
    ? [...(zoneSet ? setPieces(zoneSet.id, GAME_DATA) : []), ...plainGearOfZone(zone.id)]
    : [];
  /** Cảnh giới yêu tộc ở giới và độ khó đang xem. */
  const realm = (kind: "normal" | "elite" | "boss") => beastRealm(zoneId, runMode, kind);
  /** Các hệ boss sẽ đi qua; Vô tận ghi đủ tới boss cuối. */
  const bossOf = (z: (typeof zones)[number]) =>
    mode === "vo-tan"
      ? endlessBossElements(z, MAX_BOSS_ELEMENTS)
      : bossElements(z, modeRules(runMode, custom).bossExtraElements);
  const about = (
    <>
      <p className="m-0 text-muted">{MODES.find((m) => m.id === mode)?.desc}</p>
      {rules.length > 0 ? <p className="m-0 text-gold">{rules.join(" · ")}</p> : null}
    </>
  );

  const towerRow = towerRows(player.zones).find((r) => r.zoneId === towerZone);
  const cta =
    mode === "leo-thap" && towerRow
      ? {
          text: `Leo trọng ${towerRow.stage + 1}`,
          sub: `bắt đầu từ tầng ${towerFloorNo(towerRow.stage, 1)}`,
        }
      : {
          text: "Bắt đầu",
          sub:
            mode === "ngay" && daily
              ? daily.completed
                ? "hôm nay đã nhận thưởng riêng"
                : "lượt có thưởng riêng hôm nay"
              : mode === "tu-tao"
                ? "luyện tập, không có thưởng"
                : undefined,
        };
  const endless =
    mode === "vo-tan"
      ? player.zones.find((z) => z.zoneId === zoneId && z.mode === "vo-tan")
      : undefined;

  return (
    <SubScreen
      split
      footer={
        <>
          {error ? (
            <p role="alert" className="m-0 shrink-0 text-lg leading-none text-[#ff8f85]">
              {error}
            </p>
          ) : null}
          <Button
            variant="battle"
            className={`min-h-16 shrink-0 leading-none ${lock ? "px-1! text-lg" : "text-[28px]"}`}
            disabled={busy || !ready}
            sub={lock ? undefined : cta.sub}
            onClick={start}
          >
            {lock ?? cta.text}
          </Button>
        </>
      }
    >
      <div role="group" aria-label="Chế độ" className="grid shrink-0 grid-cols-5 gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-label={m.name}
            aria-pressed={m.id === mode}
            onClick={() => setMode(m.id)}
            className={`px-btn flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-base leading-none tracking-[-0.5px] ${
              m.id === mode ? "bg-on text-gold [--px-c:var(--color-gold)]" : "bg-panel"
            }`}
          >
            <ItemIcon item={m.icon} />
            <span className="max-[400px]:text-[16px] max-[380px]:tracking-[-1px]">{m.short}</span>
          </button>
        ))}
      </div>

      {mode === "ngay" ? (
        <DailyCard daily={daily} about={about} />
      ) : mode === "leo-thap" ? (
        <ThapPanel
          zones={player.zones}
          characterId={characterId}
          value={towerZone}
          onChange={setTowerPick}
          about={about}
        />
      ) : zone ? (
        <StagePicker
          label="Chọn giới"
          allLabel={`${zones.length} giới`}
          stages={stages}
          value={zoneId}
          onChange={pickZone}
          tag={
            <>
              Giới {zone.tier}/{zones.length}
              {rank === null ? null : ` · Bậc ${rank}`}
              {cleared(zone.id) ? <span className="text-jade"> ✓</span> : null}
            </>
          }
          info={
            <>
              {mode === "thuong" && lockOf(zone) === null ? (
                <DoKhoList
                  zones={player.zones}
                  zoneId={zone.id}
                  value={level}
                  onChange={setLevel}
                />
              ) : (
                about
              )}
              <Section title="Trong giới" />
              <p className="m-0">
                <span className="text-muted">Boss </span>
                {nameOf(zone.boss.id)}, <BeastRealm realm={realm("boss")} />
              </p>
              <BossElements list={bossOf(zone)} />
              <p className="m-0">
                <span className="text-muted">Tinh anh </span>
                {names(zone.elites.map((e) => e.id))}, <BeastRealm realm={realm("elite")} />
              </p>
              <p className="m-0">
                <span className="text-muted">Yêu thú </span>
                {names(zone.waves.flatMap((w) => w.monsters.map((m) => m.id)))},{" "}
                <BeastRealm realm={realm("normal")} />
              </p>
              <ZoneAffinity element={combatElement(zone)} characterId={characterId} />
              <Section title="Có thể rơi" />
              <div className="flex flex-wrap gap-2">
                {drops.map((t) => (
                  <span
                    key={t.id}
                    title={t.name}
                    className="px-frame grid size-12 place-items-center bg-panel-2"
                  >
                    <ItemIcon item={t.id} label={t.name} />
                  </span>
                ))}
              </div>
              <p className="m-0 text-base text-muted">
                Bộ {zoneSet?.name} và đồ lẻ
                {zone.element ? (
                  <>
                    , hiếm khi ra đồ hệ <ElementTag id={zone.element} />
                  </>
                ) : null}
                . Độ khó càng cao thì phẩm và chỉ số càng tốt.
              </p>
              {zone.mechanicDesc ? <p className="m-0">{zone.mechanicDesc}</p> : null}
            </>
          }
        >
          <Matchup element={combatElement(zone)} characterId={characterId} /> ·{" "}
          {mode === "vo-tan" ? "không giới hạn giờ" : `${minutes} phút`}
          <span className="mt-1 block text-[#c084fc]">
            Boss <BeastRealm realm={realm("boss")} />
          </span>
        </StagePicker>
      ) : null}

      {mode === "thuong" && zone && lockOf(zone) === null ? (
        // Màn ngang đã có danh sách bậc ngay trong chi tiết giới.
        <div className="contents ngang:hidden">
          <DoKhoPicker zones={player.zones} zoneId={zone.id} value={level} onChange={setLevel} />
        </div>
      ) : null}
      {mode === "vo-tan" ? (
        <div className="grid shrink-0 grid-cols-3 gap-2">
          {(
            [
              ["Lâu nhất", endless?.bestTimeSec ? fmtDuration(endless.bestTimeSec) : "chưa có"],
              ["Diệt nhiều nhất", shortNumber(endless?.bestKills ?? 0)],
              ["Mốc kế tiếp", fmtDuration(nextMark(endless?.bestTimeSec ?? 0))],
            ] as const
          ).map(([name, v]) => (
            <div key={name} className="px-frame bg-panel p-2 text-center leading-none">
              <span className="block whitespace-nowrap text-base leading-none text-muted">
                {name}
              </span>
              <span className="mt-1 block text-2xl leading-none text-gold">{v}</span>
            </div>
          ))}
        </div>
      ) : null}
      {mode === "tu-tao" ? <CustomForm value={custom} onChange={setCustom} /> : null}

      <div
        className={`grid shrink-0 gap-1.5 ${mode === "ngay" ? "" : "grid-cols-[1fr_1.1fr_1.1fr]"}`}
      >
        {mode === "ngay" ? null : (
          <button
            type="button"
            aria-label={`Tu sĩ ${GAME_DATA.characters.find((c) => c.id === characterId)?.name}, bấm để đổi`}
            aria-haspopup="dialog"
            onClick={() => setPanel("tu-si")}
            className="px-btn flex h-[54px] min-w-0 items-center gap-1 whitespace-nowrap bg-panel px-1 text-left text-base leading-none"
          >
            <CharacterIcon character={characterId} />
            <span className="min-w-0">
              <span className="block truncate">
                {GAME_DATA.characters.find((c) => c.id === characterId)?.name}
              </span>
              <span className="mt-0.5 block text-gold">Đổi ⇄</span>
            </span>
          </button>
        )}
        <PetRow
          pets={player.pets}
          characterId={mode === "ngay" ? (daily?.characterId ?? "") : characterId}
        />
        {mode === "ngay" ? null : (
          <button
            type="button"
            aria-haspopup="dialog"
            disabled={!summary}
            onClick={() => setPanel("luc-chien")}
            className="px-btn flex h-[54px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap bg-panel text-base leading-none"
          >
            <span className="text-gold">
              Lực chiến {summary ? shortNumber(summary.sheet.power) : "…"}
            </span>
            {summary && summary.upgrades.length > 0 ? (
              <span className="text-jade">▲ {summary.upgrades.length} chỗ nâng</span>
            ) : (
              <span className="text-muted">Xem ›</span>
            )}
          </button>
        )}
      </div>

      <TamMa characterId={mode === "ngay" ? (daily?.characterId ?? "") : characterId} />
      <DoiTuSi
        player={player}
        open={panel === "tu-si"}
        onClose={() => setPanel(null)}
        against={target ? combatElement(target) : undefined}
      />
      <Modal open={panel === "luc-chien"} title="Lực chiến từ đâu" onClose={() => setPanel(null)}>
        {panel === "luc-chien" && summary ? (
          <LucChienTable {...summary} characterId={characterId} />
        ) : null}
      </Modal>
    </SubScreen>
  );
}

/** Mốc 5 phút kế tiếp sau kỷ lục, để có mục tiêu trước khi vào Vô tận. */
const nextMark = (sec: number): number => (Math.floor(sec / 300) + 1) * 300;

function DailyCard({ daily, about }: { daily: DailyView | null; about: ReactNode }) {
  const [open, setOpen] = useState(false);
  const zone = GAME_DATA.zones.find((z) => z.id === daily?.zoneId);
  if (!daily || !zone)
    return (
      <Card className="grid min-h-[176px] flex-1 place-items-center text-lg text-muted">
        Đang bốc thử thách hôm nay…
      </Card>
    );
  const ch = GAME_DATA.characters.find((c) => c.id === daily.characterId);
  return (
    <>
      <StageCard
        zoneId={zone.id}
        boss={zone.boss.id}
        name={zone.name}
        locked={false}
        tag={`Ngày ${daily.date.split("-").reverse().join("/")}`}
        actions={<InfoButton label="Chi tiết thử thách hôm nay" onClick={() => setOpen(true)} />}
        prev={<CharacterIcon character={daily.characterId} zoom={2} />}
      >
        <span className="flex flex-col gap-1.5">
          <span>
            {ch?.name} · <Matchup element={combatElement(zone)} characterId={daily.characterId} />
          </span>
          <span className="text-gold">
            {rulesText(daily.completed ? { ...daily.rules, rewardMult: 1 } : daily.rules).join(
              " · ",
            )}
          </span>
          {daily.completed ? <span className="text-jade">Hôm nay đã hoàn thành</span> : null}
        </span>
      </StageCard>
      <Modal open={open} title="Thử thách ngày" onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-2 text-lg leading-tight">
          {about}
          <ZoneAffinity element={combatElement(zone)} characterId={daily.characterId} />
          {zone.mechanicDesc ? <p className="m-0">{zone.mechanicDesc}</p> : null}
          {daily.completed ? (
            <p className="m-0 text-jade">
              Hôm nay đã hoàn thành. Chơi lại vẫn được, thưởng như thường.
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  );
}

/** Mức chọn sẵn của Tự tạo, đi từng nấc bằng nút − và +. */
const STEPS: readonly {
  key: keyof CustomRules;
  label: string;
  values: readonly number[];
  fmt: (v: number) => string;
}[] = [
  {
    key: "hpMult",
    label: "Máu yêu thú",
    values: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5],
    fmt: times,
  },
  {
    key: "speedMult",
    label: "Tốc độ",
    values: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.4, 1.6, 1.8, 2],
    fmt: times,
  },
  {
    key: "densityMult",
    label: "Mật độ",
    values: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5],
    fmt: times,
  },
  {
    key: "durationSec",
    label: "Thời lượng",
    values: [1, 2, 3, 5, 8, 10, 12, 15, 20, 25, 30].map((m) => m * 60),
    fmt: (v) => `${v / 60} phút`,
  },
];

function CustomForm(props: { value: CustomRules; onChange: (v: CustomRules) => void }) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-1.5">
      {STEPS.map((s) => {
        const v = props.value[s.key];
        // Trận trước có thể nhớ một mức nằm giữa hai nấc.
        const less = s.values.findLast((x) => x < v);
        const more = s.values.find((x) => x > v);
        const button = (to: number | undefined, sign: string, label: string) => (
          <button
            type="button"
            aria-label={`${label} ${s.label.toLowerCase()}`}
            disabled={to === undefined}
            onClick={() => {
              if (to !== undefined) props.onChange({ ...props.value, [s.key]: to });
            }}
            className="px-btn size-11 shrink-0 bg-panel pb-1 text-2xl leading-none disabled:opacity-35"
          >
            {sign}
          </button>
        );
        return (
          <div key={s.key} className="px-frame flex min-w-0 items-center justify-between bg-panel">
            {button(less, "−", "Giảm")}
            <span className="whitespace-nowrap text-center text-base leading-none tracking-[-0.5px] text-muted">
              {s.label}
              <span className="mt-0.5 block text-lg leading-none text-gold">{s.fmt(v)}</span>
            </span>
            {button(more, "+", "Tăng")}
          </div>
        );
      })}
    </div>
  );
}
