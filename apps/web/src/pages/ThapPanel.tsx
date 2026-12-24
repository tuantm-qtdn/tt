import {
  GAME_DATA,
  MAIN_ZONES,
  TOWER,
  towerFirstClear,
  towerFloorNo,
  towerUnlocked,
} from "@tt/shared";
import type { Player } from "../api/game.tsx";
import { ZoneAffinity } from "../components/ui/Affinity.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { StagePicker } from "../components/ui/StagePicker.tsx";

const ZONES = MAIN_ZONES;

export interface TowerRow {
  readonly zoneId: string;
  readonly stage: number;
  /** Số tầng cao nhất đã vượt trong trọng, 0 đến 10. */
  readonly best: number;
  readonly cleared: boolean;
  readonly open: boolean;
}

/** Tiến độ 9 trọng tháp từ GET /state. */
export function towerRows(zones: Player["zones"]): TowerRow[] {
  const mine = zones.filter((z) => z.mode === "leo-thap");
  const cleared = mine.filter((z) => z.cleared).map((z) => z.zoneId);
  return ZONES.map((z, stage) => ({
    zoneId: z.id,
    stage,
    best: mine.find((p) => p.zoneId === z.id)?.bestFloor ?? 0,
    cleared: cleared.includes(z.id),
    open: towerUnlocked(ZONES, cleared, z.id),
  }));
}

/** Trọng nên leo tiếp: trọng mở đầu tiên chưa phá, đã phá hết thì trọng cuối. */
export const nextTowerZone = (rows: readonly TowerRow[]): string =>
  (rows.find((r) => r.open && !r.cleared) ?? rows[rows.length - 1])?.zoneId ?? "";

/** Tầng cao nhất tính từ chân tháp. */
export const towerTop = (rows: readonly TowerRow[]): number =>
  rows.reduce((m, r) => (r.best > 0 ? Math.max(m, towerFloorNo(r.stage, r.best)) : m), 0);

/** Chọn trọng của Tháp Cửu Trọng ở màn Vào trận. */
export function ThapPanel(props: {
  zones: Player["zones"];
  characterId: string;
  value: string;
  onChange: (zoneId: string) => void;
}) {
  const rows = towerRows(props.zones);
  const row = rows.find((r) => r.zoneId === props.value);
  const zone = row ? ZONES[row.stage] : undefined;
  const left = row && zone ? towerFirstClear(zone, row.best, TOWER.floors) : null;
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 flex justify-between text-lg text-muted">
        <span>Tháp Cửu Trọng</span>
        <span className="text-gold">
          Tầng cao nhất {towerTop(rows)}/{ZONES.length * TOWER.floors}
        </span>
      </p>
      <StagePicker
        label="Trọng tháp"
        value={props.value}
        onChange={props.onChange}
        stages={rows.map((r) => ({
          zoneId: r.zoneId,
          boss: ZONES[r.stage]?.boss.id ?? "",
          element: ZONES[r.stage]?.element ?? "kim",
          name: `Tầng ${towerFloorNo(r.stage, 1)}–${towerFloorNo(r.stage, TOWER.floors)}`,
          note: ZONES[r.stage]?.name ?? "",
          done: r.cleared,
          locked: r.open ? null : "Phá trọng dưới để mở",
        }))}
      >
        {row?.open && zone ? (
          <>
            <p className="m-0 flex justify-between">
              <span className="text-muted">
                Boss {GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name}
              </span>
              <span className={row.cleared ? "text-jade" : ""}>
                {row.cleared ? "Đã phá" : `${row.best}/${TOWER.floors} tầng`}
              </span>
            </p>
            <ProgressBar value={row.best / TOWER.floors} label={`Tiến độ trọng ${row.stage + 1}`} />
            <ZoneAffinity element={zone.element} characterId={props.characterId} />
            {zone.mechanicDesc ? <p className="m-0 text-muted">{zone.mechanicDesc}</p> : null}
            {left && left.floors > 0 ? (
              <p className="m-0 flex flex-wrap items-center gap-x-2">
                <span className="text-muted">Thưởng lần đầu còn</span>
                <SmallIcon icon="linh-thach" label="linh thạch" />
                {left.spiritStones.toLocaleString("vi-VN")}
                <SmallIcon icon="ngo-dao" label="Ngộ đạo" />
                {left.insight}
              </p>
            ) : null}
          </>
        ) : null}
      </StagePicker>
    </div>
  );
}
