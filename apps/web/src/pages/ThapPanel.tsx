import { GAME_DATA, TOWER, towerFirstClear, towerFloorNo, towerUnlocked } from "@tt/shared";
import type { Player } from "../api/game.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";

const ZONES = GAME_DATA.zones;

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
  value: string;
  onChange: (zoneId: string) => void;
}) {
  const rows = towerRows(props.zones);
  return (
    <section aria-label="Tháp Cửu Trọng" className="flex flex-col gap-2">
      <h2 className="m-0 flex justify-between text-xl text-muted">
        <span>Tháp Cửu Trọng</span>
        <span className="text-gold">
          Tầng cao nhất {towerTop(rows)}/{ZONES.length * TOWER.floors}
        </span>
      </h2>
      {rows.map((r) => {
        const zone = ZONES[r.stage];
        if (!zone) return null;
        const boss = GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name;
        const left = towerFirstClear(zone, r.best, TOWER.floors);
        return (
          <button
            key={r.zoneId}
            type="button"
            disabled={!r.open}
            aria-pressed={r.zoneId === props.value}
            onClick={() => props.onChange(r.zoneId)}
            className={`px-frame flex flex-col gap-1 p-3 text-left text-lg disabled:opacity-50 ${
              r.zoneId === props.value ? "bg-panel-2 [--px-c:var(--color-jade)]" : "bg-panel"
            }`}
          >
            <span className="flex justify-between gap-2">
              <span className="text-xl text-gold">
                Tầng {towerFloorNo(r.stage, 1)}–{towerFloorNo(r.stage, TOWER.floors)}
              </span>
              <span className={r.cleared ? "text-jade" : "text-muted"}>
                {r.cleared
                  ? "đã phá"
                  : r.open
                    ? `${r.best}/${TOWER.floors} tầng`
                    : "phá trọng dưới để mở"}
              </span>
            </span>
            {r.open ? (
              <>
                <ProgressBar value={r.best / TOWER.floors} label={`Tiến độ trọng ${r.stage + 1}`} />
                <span className="text-muted">
                  {zone.name} · boss {boss}
                  {zone.mechanicDesc ? ` · ${zone.mechanicDesc}` : ""}
                </span>
                {left.floors > 0 ? (
                  <span className="text-muted">
                    Thưởng lần đầu còn: {left.spiritStones.toLocaleString("vi-VN")} linh thạch,{" "}
                    {left.insight} Ngộ đạo
                  </span>
                ) : null}
              </>
            ) : null}
          </button>
        );
      })}
    </section>
  );
}
