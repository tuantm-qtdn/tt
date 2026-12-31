import {
  bossElements,
  combatElement,
  GAME_DATA,
  metaCost,
  TOWER,
  TOWER_NODES,
  towerFirstClear,
  towerFloorNo,
  towerNodeBlocker,
  ZONE_LADDER,
} from "@tt/shared";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import type { Player } from "../api/game.tsx";
import { backTo } from "../app/back.ts";
import { BossElements, Matchup, ZoneAffinity } from "../components/ui/Affinity.tsx";
import { Modal } from "../components/ui/Modal.tsx";
import { InfoButton } from "../components/ui/Screen.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";
import { StageCard } from "../components/ui/StagePicker.tsx";

export interface TowerRow {
  readonly zoneId: string;
  readonly stage: number;
  /** Số tầng cao nhất đã vượt trong trọng, 0 đến 10. */
  readonly best: number;
}

/** Tiến độ các trọng tháp từ GET /state. */
export function towerRows(zones: Player["zones"]): TowerRow[] {
  const mine = zones.filter((z) => z.mode === "leo-thap");
  return ZONE_LADDER.map((z, stage) => ({
    zoneId: z.id,
    stage,
    best: mine.find((p) => p.zoneId === z.id)?.bestFloor ?? 0,
  }));
}

/** Trọng đang chờ phá: trọng đầu tiên chưa qua tầng 10, đã phá hết thì trọng cuối. */
export const frontier = (rows: readonly TowerRow[]): TowerRow | undefined =>
  rows.find((r) => r.best < TOWER.floors) ?? rows[rows.length - 1];

/** Tổng số tầng đã vượt, cùng cách tính với bảng xếp hạng. */
export const towerTop = (rows: readonly TowerRow[]): number =>
  rows.reduce((sum, r) => sum + r.best, 0);

/** Số nút Tháp đồ nâng được ngay với số Tháp ấn đang có. */
export function towerNodesToBuy(player: Pick<Player, "towerTree" | "currencies">): number {
  const seals = player.currencies["thap-an"] ?? 0;
  return TOWER_NODES.filter((n) => {
    const level = player.towerTree.find((o) => o.nodeId === n.id)?.level ?? 0;
    return towerNodeBlocker(n, player.towerTree) === null && metaCost(n, level) <= seals;
  }).length;
}

/** Thông Thiên Tháp ở màn Vào trận: kỷ lục, 20 trọng và lối vào Tháp đồ. Lượt nào cũng từ tầng 1. */
export function ThapPanel(props: {
  player: Player;
  characterId: string;
  /** Mô tả chế độ, đặt đầu bảng chi tiết. */
  about: ReactNode;
}) {
  const { player } = props;
  const [open, setOpen] = useState(false);
  const rows = towerRows(player.zones);
  const top = towerTop(rows);
  const row = frontier(rows);
  const zone = row ? ZONE_LADDER[row.stage] : undefined;
  if (!row || !zone) return null;
  const left = towerFirstClear(zone, row.best, TOWER.floors);
  const boss = GAME_DATA.monsters.find((m) => m.id === zone.boss.id)?.name;
  const upgrades = towerNodesToBuy(player);
  return (
    <>
      <StageCard
        zoneId={zone.id}
        boss={zone.boss.id}
        name="Thông Thiên Tháp"
        locked={false}
        tag={
          <>
            Cao nhất{" "}
            <span className="text-gold">
              tầng {top}/{ZONE_LADDER.length * TOWER.floors}
            </span>
          </>
        }
        actions={<InfoButton label="Chi tiết Leo tháp" onClick={() => setOpen(true)} />}
      >
        {left.floors > 0 ? (
          <>
            Đang chờ ở tầng {towerFloorNo(row.stage, TOWER.floors)}: {boss}
            <span className="mt-1 block">
              <Matchup element={combatElement(zone)} characterId={props.characterId} />
            </span>
          </>
        ) : (
          <span className="text-jade">Đã lên đỉnh tháp</span>
        )}
      </StageCard>
      <ol
        aria-label="Các trọng tháp"
        className="px-frame m-0 grid shrink-0 list-none grid-cols-10 gap-1 bg-panel p-2"
      >
        {rows.map((r) => (
          <li
            key={r.zoneId}
            aria-label={`Trọng ${r.stage + 1}: vượt ${r.best}/${TOWER.floors} tầng`}
            className={`relative grid h-8 min-w-0 place-items-center overflow-hidden text-lg leading-none ${
              r.best >= TOWER.floors
                ? "bg-[#1d4a3c] text-jade shadow-[inset_0_0_0_2px_#2f7a61]"
                : r.stage === row.stage
                  ? "bg-on text-gold shadow-[inset_0_0_0_2px_var(--color-gold)]"
                  : "bg-panel-2 text-muted shadow-[inset_0_0_0_2px_#36425a]"
            }`}
          >
            {towerFloorNo(r.stage, TOWER.floors)}
          </li>
        ))}
      </ol>
      <Link
        to="/them/thap-do"
        state={backTo("/vao-tran?mode=leo-thap")}
        className="px-btn flex h-14 shrink-0 items-center gap-2 bg-panel px-3 text-xl leading-none text-text no-underline"
      >
        <SmallIcon icon="thap-an" zoom={2} />
        <span className="min-w-0 flex-1">
          <span className="block">Tháp đồ</span>
          <span className="mt-1 block truncate text-base leading-none text-muted">
            Chỉ dùng trong tháp
          </span>
        </span>
        <span className="text-right">
          <span className="block text-gold">
            {(player.currencies["thap-an"] ?? 0).toLocaleString("vi-VN")} Tháp ấn
          </span>
          {upgrades > 0 ? (
            <span className="mt-1 block text-base leading-none text-jade">
              ▲ {upgrades} nút nâng được
            </span>
          ) : null}
        </span>
        <span aria-hidden>›</span>
      </Link>
      <Modal open={open} title="Leo tháp" onClose={() => setOpen(false)}>
        <div className="flex flex-col gap-2 text-lg leading-tight">
          {props.about}
          <p className="m-0">
            Cứ {TOWER.floors} tầng là một trọng, cảnh và yêu thú theo một giới. Trọng đã phá từ lượt
            trước thì qua nhanh: yêu thú còn một nửa, linh khí vẫn đủ, chỉ dừng chọn cửa{" "}
            {TOWER.known.doorFloors.length} lần.
          </p>
          <p className="m-0">
            Thỉnh thoảng gặp <span className="text-gold">Cửa Phi Thăng</span> để bay thẳng qua vài
            tầng. Ở một tầng quá {TOWER.rage.afterSec / 60} phút thì yêu thú nổi giận, càng lúc càng
            nhanh và đau.
          </p>
          <p className="m-0">
            <span className="text-muted">Trọng đang chờ phá theo </span>
            {zone.name}
            <span className="text-muted">, boss </span>
            {boss}
          </p>
          <BossElements list={bossElements(zone)} />
          <ZoneAffinity element={combatElement(zone)} characterId={props.characterId} />
          {left.floors > 0 ? (
            <p className="m-0 flex flex-wrap items-center gap-x-2">
              <span className="text-muted">Thưởng lần đầu còn lại của trọng này</span>
              <SmallIcon icon="linh-thach" label="linh thạch" />
              {left.spiritStones.toLocaleString("vi-VN")}
              <SmallIcon icon="ngo-dao" label="Ngộ đạo" />
              {left.insight}
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  );
}
