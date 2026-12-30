import { GAME_DATA, type LeaderboardId, type LeaderboardView, REALMS } from "@tt/shared";
import { useEffect, useState } from "react";
import { api } from "../api/client.ts";
import { SubScreen } from "../components/ui/Kit.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { fmtDuration, KyLuc } from "./KyLucPage.tsx";

const BOARDS: readonly { id: LeaderboardId; label: string; note: string }[] = [
  {
    id: "canh-gioi",
    label: "Cảnh giới",
    note: "Tính theo tu sĩ có cảnh giới cao nhất. Cùng cảnh giới thì hơn nhau ở tu vi.",
  },
  { id: "thap", label: "Leo tháp", note: "Tầng cao nhất đã vượt ở Thông Thiên Tháp." },
  { id: "vo-tan", label: "Vô tận", note: "Sống lâu nhất trong một trận Thiên kiếp vô tận." },
];

type Row = LeaderboardView["rows"][number];

export function scoreText(board: LeaderboardId, row: Pick<Row, "value">): string {
  if (board === "canh-gioi") return REALMS[row.value]?.name ?? `Bậc ${row.value}`;
  return board === "thap" ? `Tầng ${row.value}` : fmtDuration(row.value);
}

function detail(row: Row): string | null {
  if (row.characterId)
    return GAME_DATA.characters.find((c) => c.id === row.characterId)?.name ?? null;
  if (row.zoneId) return GAME_DATA.zones.find((z) => z.id === row.zoneId)?.name ?? null;
  return null;
}

type Tab = LeaderboardId | "ky-luc";
const TABS: readonly { id: Tab; name: string }[] = [
  ...BOARDS.map((b) => ({ id: b.id, name: b.label })),
  { id: "ky-luc", name: "Kỷ lục" },
];

/** Bảng xếp hạng mọi người chơi (chỉ có đạo hiệu và thành tích), và kỷ lục của riêng mình. */
export function XepHangPage({ start = "canh-gioi" }: { start?: Tab }) {
  const [tab, setTab] = useState<Tab>(start);
  const [me, setMe] = useState<Row | null>(null);
  const pick = (t: Tab) => {
    setMe(null);
    setTab(t);
  };
  return (
    <SubScreen
      narrow
      footer={
        tab !== "ky-luc" && me ? <RankRow board={tab} row={me} note="Hạng của bạn" /> : undefined
      }
    >
      <TabRow label="Bảng xếp hạng" tabs={TABS} value={tab} onChange={pick} />
      {tab === "ky-luc" ? <KyLuc /> : <Board key={tab} board={tab} onMe={setMe} />}
    </SubScreen>
  );
}

function Board({ board, onMe }: { board: LeaderboardId; onMe: (row: Row | null) => void }) {
  const [rows, setRows] = useState<readonly Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let stale = false;
    api<LeaderboardView>("GET", `/leaderboard?board=${board}`)
      .then((v) => {
        if (stale) return;
        setRows(v.rows);
        onMe(v.rows.find((r) => r.me) ?? null);
      })
      .catch((e: unknown) => {
        if (!stale) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      stale = true;
    };
  }, [board]);

  if (error) return <p className="m-0 text-lg text-[#ff8f85]">{error}</p>;
  if (!rows) return <p className="m-0 text-lg text-muted">Đang tải…</p>;
  if (rows.length === 0)
    return <p className="m-0 text-lg text-muted">Chưa ai có tên. Hãy là người đầu tiên.</p>;
  // Bục: nhì, nhất, ba. Dưới ba người thì chỗ trống bỏ qua.
  const podium = [rows[1], rows[0], rows[2]];
  return (
    <>
      <p className="m-0 text-center text-base leading-tight text-muted">
        {BOARDS.find((b) => b.id === board)?.note}
      </p>
      <ol aria-label="Ba hạng đầu" className="m-0 grid list-none grid-cols-3 items-end gap-2 p-0">
        {podium.map((r, i) =>
          r ? (
            <li
              key={i}
              className={`px-frame flex min-w-0 flex-col items-center justify-end gap-1.5 px-1 pb-2.5 pt-3 text-center leading-none ${PODIUM[i]}`}
            >
              {r.characterId ? (
                <CharacterIcon character={r.characterId} zoom={i === 1 ? 2 : 1.5} />
              ) : (
                <ItemIcon item="cup-vang" zoom={i === 1 ? 2 : 1.5} />
              )}
              <span
                className={i === 1 ? "text-4xl leading-none text-gold" : "text-3xl leading-none"}
              >
                {r.rank}
              </span>
              <span className="w-full truncate text-lg leading-none">{r.name}</span>
              <span className="text-base leading-tight text-jade">{scoreText(board, r)}</span>
            </li>
          ) : (
            <li key={i} aria-hidden />
          ),
        )}
      </ol>
      <ol start={4} className="m-0 flex list-none flex-col gap-1.5 p-0">
        {rows.slice(3).map((r, i) => (
          <li key={i} aria-current={r.me ? "true" : undefined}>
            <RankRow board={board} row={r} />
          </li>
        ))}
      </ol>
    </>
  );
}
const PODIUM = [
  "min-h-[142px] bg-panel [--px-c:#aab4c8]",
  "min-h-[182px] bg-on [--px-c:var(--color-gold)]",
  "min-h-[128px] bg-panel [--px-c:#b9794a]",
];

function RankRow({ board, row: r, note }: { board: LeaderboardId; row: Row; note?: string }) {
  return (
    <div
      className={`px-frame flex min-h-14 items-center gap-3 px-3 py-1.5 text-lg leading-tight ${r.me ? "bg-on [--px-c:var(--color-gold)]" : "bg-panel"}`}
    >
      <span className={`w-9 shrink-0 text-center text-2xl ${r.me ? "text-gold" : "text-muted"}`}>
        {r.rank}
      </span>
      {r.characterId ? <CharacterIcon character={r.characterId} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">
          {r.name}
          {r.me && !note ? <span className="text-gold"> (bạn)</span> : null}
        </span>
        <span className="block text-base leading-tight text-muted">{note ?? detail(r)}</span>
      </span>
      <span className="shrink-0 text-right text-jade">{scoreText(board, r)}</span>
    </div>
  );
}
