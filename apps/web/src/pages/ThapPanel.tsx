import {
  GAME_DATA,
  TOWER,
  towerFirstClear,
  towerFloorNo,
  towerUnlocked,
  bossElements,
  combatElement,
  type CombatElement,
  ZONE_LADDER,
} from "@tt/shared";
import type { ReactNode } from "react";
import type { Player } from "../api/game.tsx";
import { BossElements, Matchup, ZoneAffinity } from "../components/ui/Affinity.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { StagePicker } from "../components/ui/StagePicker.tsx";

const ZONES = ZONE_LADDER;

const elementAt = (stage: number): CombatElement => {
  const zone = ZONES[stage];
  return zone ? combatElement(zone) : "kim";
};

export interface TowerRow {
  readonly zoneId: string;
  readonly stage: number;
  /** Số tầng cao nhất đã vượt trong trọng, 0 đến 10. */
  readonly best: number;
  readonly cleared: boolean;
  readonly open: boolean;
}

/** Tiến độ các trọng tháp từ GET /state. */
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

/** Tổng số tầng đã vượt, cùng cách tính với bảng xếp hạng; leo tuần tự thì cũng là tầng cao nhất. */
export const towerTop = (rows: readonly TowerRow[]): number =>
  rows.reduce((sum, r) => sum + r.best, 0);

/** Chọn trọng của Thông Thiên Tháp ở màn Vào trận. */
export function ThapPanel(props: {
  zones: Player["zones"];
  characterId: string;
  value: string;
  onChange: (zoneId: string) => void;
  /** Mô tả chế độ, đặt đầu bảng chi tiết. */
  about: ReactNode;
}) {
  const rows = towerRows(props.zones);
  const row = rows.find((r) => r.zoneId === props.value);
  const zone = row ? ZONES[row.stage] : undefined;
  const left = row && zone ? towerFirstClear(zone, row.best, TOWER.floors) : null;
  return (
    <>
      <StagePicker
        label="Thông Thiên Tháp"
        allLabel={`${rows.length} trọng`}
        tag={
          <>
            Cao nhất{" "}
            <span className="text-gold">
              {towerTop(rows)}/{ZONES.length * TOWER.floors}
            </span>
          </>
        }
        value={props.value}
        onChange={props.onChange}
        stages={rows.map((r) => ({
          zoneId: r.zoneId,
          boss: ZONES[r.stage]?.boss.id ?? "",
          element: elementAt(r.stage),
          name: `Tầng ${towerFloorNo(r.stage, 1)}–${towerFloorNo(r.stage, TOWER.floors)}`,
          done: r.cleared,
          locked: r.open ? null : "Phá trọng dưới để mở",
        }))}
        info={
          zone ? (
            <>
              {props.about}
              <p className="m-0">
                <span className="text-muted">Trọng này theo </span>
                {zone.name}
                <span className="text-muted">, boss </span>
                {GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name}
              </p>
              <BossElements list={bossElements(zone)} />
              <ZoneAffinity element={combatElement(zone)} characterId={props.characterId} />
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
          ) : null
        }
      >
        {row && zone ? (
          <>
            <Matchup element={combatElement(zone)} characterId={props.characterId} /> · trọng{" "}
            {row.stage + 1}
            <span className="mt-1 block">
              Boss {GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name}
            </span>
          </>
        ) : null}
      </StagePicker>
      {row ? (
        <div
          role="img"
          aria-label={`Đã vượt ${row.best}/${TOWER.floors} tầng của trọng ${row.stage + 1}`}
          className="px-frame flex shrink-0 gap-1 bg-panel p-2"
        >
          {Array.from({ length: TOWER.floors }, (_, i) => (
            <span
              key={i}
              className={`grid h-9 min-w-0 flex-1 place-items-center text-lg leading-none ${
                i < row.best
                  ? "bg-[#1d4a3c] text-jade shadow-[inset_0_0_0_2px_#2f7a61]"
                  : i === row.best && row.open
                    ? "bg-on text-gold shadow-[inset_0_0_0_2px_var(--color-gold)]"
                    : "bg-panel-2 text-muted shadow-[inset_0_0_0_2px_#36425a]"
              }`}
            >
              {towerFloorNo(row.stage, i + 1)}
            </span>
          ))}
        </div>
      ) : null}
    </>
  );
}
