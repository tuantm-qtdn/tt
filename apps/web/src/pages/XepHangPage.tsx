import { GAME_DATA, type LeaderboardId, type LeaderboardView, REALMS } from "@tt/shared";
import { useEffect, useState } from "react";
import { api } from "../api/client.ts";
import { PageHeader } from "../components/ui/PageHeader.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { CharacterIcon } from "../components/ui/SheetIcon.tsx";
import { fmtDuration } from "./KyLucPage.tsx";

const BOARDS: readonly { id: LeaderboardId; label: string; note: string }[] = [
  {
    id: "canh-gioi",
    label: "Cảnh giới",
    note: "Tính theo tu sĩ có cảnh giới cao nhất. Cùng cảnh giới thì hơn nhau ở tu vi.",
  },
  { id: "thap", label: "Leo tháp", note: "Tầng cao nhất đã vượt ở Tháp Cửu Trọng." },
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

/** Bảng xếp hạng mọi người chơi: chỉ có đạo hiệu và thành tích. */
export function XepHangPage() {
  const [board, setBoard] = useState<LeaderboardId>("canh-gioi");
  const [view, setView] = useState<LeaderboardView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    api<LeaderboardView>("GET", `/leaderboard?board=${board}`)
      .then((v) => {
        if (stale) return;
        setView(v);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!stale) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      stale = true;
    };
  }, [board]);

  const rows = view?.board === board ? view.rows : null;
  return (
    <div className="flex flex-col gap-3 p-4">
      <PageHeader title="Xếp hạng" />
      <Segmented
        label="Bảng xếp hạng"
        options={BOARDS.map((b) => [b.id, b.label] as const)}
        value={board}
        onChange={setBoard}
      />
      <p className="m-0 text-lg text-muted">{BOARDS.find((b) => b.id === board)?.note}</p>
      {error ? (
        <Card className="text-lg text-[#f87171]">{error}</Card>
      ) : !rows ? (
        <p className="m-0 text-lg text-muted">Đang tải…</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-lg text-muted">Chưa ai có tên. Hãy là người đầu tiên.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((r, i) => (
            <li key={i} aria-current={r.me ? "true" : undefined}>
              <Card
                className={`flex items-center gap-3 text-lg ${r.me ? "[--px-c:var(--color-gold)]" : ""}`}
              >
                <span
                  className={`w-9 shrink-0 text-center text-2xl ${r.rank <= 3 ? "text-gold" : "text-muted"}`}
                >
                  {r.rank}
                </span>
                {r.characterId ? <CharacterIcon character={r.characterId} /> : null}
                <div className="min-w-0 flex-1">
                  <div className="truncate">
                    {r.name}
                    {r.me ? <span className="text-gold"> (bạn)</span> : null}
                  </div>
                  <div className="text-base leading-tight text-muted">
                    {detail(r)}
                    {board === "canh-gioi" ? (
                      <>
                        {" · "}
                        <span className="text-jade">{scoreText(board, r)}</span>
                      </>
                    ) : null}
                  </div>
                </div>
                {/* Tên cảnh giới dài nên nằm ở dòng dưới, nhường chỗ cho đạo hiệu. */}
                {board === "canh-gioi" ? null : (
                  <span className="shrink-0 text-right text-jade">{scoreText(board, r)}</span>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
