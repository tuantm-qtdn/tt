import { bossKillSec, GAME_DATA, type RecordsView, towerFloorNo, towerStage } from "@tt/shared";
import { useEffect, useState } from "react";
import { api } from "../api/client.ts";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { modeName } from "./mode-text.ts";

/** 75 giây ra "1:15", 3725 ra "1:02:05". */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

const zoneName = (id: string) => GAME_DATA.zones.find((z) => z.id === id)?.name ?? id;
const charName = (id: string) => GAME_DATA.characters.find((c) => c.id === id)?.name ?? id;
const vn = (n: number) => n.toLocaleString("vi-VN");

const TABS = [
  { id: "chung", name: "Chung" },
  { id: "gioi", name: "Theo giới" },
  { id: "tu-si", name: "Theo tu sĩ" },
] as const;

/** Thẻ Kỷ lục trong màn Xếp hạng (mục 2.7): GET /records theo giới, chế độ, tu sĩ. */
export function KyLuc() {
  const [rec, setRec] = useState<RecordsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("chung");
  useEffect(() => {
    api<RecordsView>("GET", "/records")
      .then(setRec)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <>
      <TabRow label="Loại kỷ lục" tabs={TABS} value={tab} onChange={setTab} />
      {!rec ? (
        <p role="status" className={`m-0 text-lg ${error ? "text-[#f87171]" : "text-muted"}`}>
          {error ?? "Đang tải…"}
        </p>
      ) : tab === "chung" ? (
        <Totals totals={rec.totals} />
      ) : tab === "tu-si" ? (
        <PagedGrid
          key={tab}
          label="Theo tu sĩ"
          list={rec.characters}
          cols={1}
          row={78}
          render={(c) => <CharacterRecord key={c.characterId} rec={c} />}
        />
      ) : rec.zones.length === 0 ? (
        <p className="m-0 text-lg text-muted">Chưa có trận nào.</p>
      ) : (
        <PagedGrid
          key={tab}
          label="Theo giới"
          list={rec.zones}
          cols={1}
          row={78}
          render={(z) => <ZoneRecord key={`${z.zoneId}-${z.mode}`} rec={z} />}
        />
      )}
    </>
  );
}

function Totals({ totals: t }: { totals: RecordsView["totals"] }) {
  const cells = [
    ["Số trận", vn(t.runs)],
    ["Trận thắng", vn(t.wins)],
    ["Yêu thú đã diệt", vn(t.kills)],
    ["Tinh anh đã diệt", vn(t.elitesKilled)],
    ["Lò đan đã luyện", vn(t.crafts)],
    ["Thời gian chơi", fmtDuration(t.playSec)],
  ] as const;
  return (
    <dl className="m-0 grid grid-cols-2 gap-2.5">
      {cells.map(([name, value]) => (
        <div
          key={name}
          className="px-frame flex h-24 flex-col-reverse items-center justify-center gap-2 bg-panel"
        >
          <dt className="text-lg leading-none text-muted">{name}</dt>
          <dd className="m-0 text-3xl leading-none text-gold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const ROW = "px-frame flex min-w-0 items-center gap-3 bg-panel px-3 text-lg leading-tight";

/** Số đáng khoe của một giới: Vô tận là sống lâu và diệt nhiều, còn lại là hạ boss nhanh. */
export function zoneBest(z: RecordsView["zones"][number]): [string, string][] {
  const zone = GAME_DATA.zones.find((x) => x.id === z.zoneId);
  if (z.mode === "vo-tan")
    return [
      ["Lâu nhất", fmtDuration(z.bestTimeSec ?? z.longestSec)],
      ["Diệt", vn(z.bestKills)],
    ];
  // Tháp chỉ tính tầng cao nhất, một lượt leo qua nhiều trọng nên không có giờ từng trọng.
  if (z.mode === "leo-thap") return [];
  if (z.bestTimeSec === null || !zone) return [["Trụ được", fmtDuration(z.longestSec)]];
  return [["Hạ boss", fmtDuration(bossKillSec(zone, z.bestTimeSec))]];
}

function ZoneRecord({ rec: z }: { rec: RecordsView["zones"][number] }) {
  const tower = z.mode === "leo-thap";
  return (
    <div className={`${ROW} justify-between`}>
      <div className="min-w-0">
        <div className="truncate text-xl leading-tight text-gold">{zoneName(z.zoneId)}</div>
        <div className="truncate text-muted">{modeName(z.mode)}</div>
        {z.cleared ? (
          <div className="text-base leading-tight text-jade">
            {tower ? "Đã phá trọng" : "Đã phá đảo"}
          </div>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        {tower && z.bestFloor ? (
          <div>
            <span className="text-muted">Tầng </span>
            {towerFloorNo(towerStage(GAME_DATA.zones, z.zoneId), z.bestFloor)}
          </div>
        ) : null}
        {zoneBest(z).map(([name, value]) => (
          <div key={name}>
            <span className="text-muted">{name} </span>
            {value}
          </div>
        ))}
      </div>
    </div>
  );
}

function CharacterRecord({ rec: c }: { rec: RecordsView["characters"][number] }) {
  return (
    <div className={ROW}>
      <CharacterIcon character={c.characterId} zoom={2} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xl leading-tight text-gold">{charName(c.characterId)}</div>
        <div className="truncate text-muted">
          {vn(c.runs)} trận, thắng {vn(c.wins)}
        </div>
        <div className="text-muted">Cấp cao nhất {vn(c.bestLevel)}</div>
      </div>
      <div className="max-w-[50%] shrink-0 text-right">
        {c.bestWin ? (
          <>
            <div className="truncate">{zoneName(c.bestWin.zoneId)}</div>
            <div className="truncate text-jade">{modeName(c.bestWin.mode)}</div>
          </>
        ) : (
          <div className="text-muted">Chưa hạ boss</div>
        )}
        {c.fastestBoss ? (
          <div>
            <span className="text-muted">Hạ boss </span>
            {fmtDuration(c.fastestBoss.sec)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
