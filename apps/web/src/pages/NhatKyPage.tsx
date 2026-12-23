import type { JournalEntry } from "@tt/shared";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Card } from "../components/ui/Card.tsx";
import { journalLine, type Tone } from "./journal-text.ts";

const TONE: Record<Tone, string> = {
  gold: "text-gold",
  jade: "text-jade",
  red: "text-[#f87171]",
  text: "text-text",
};

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

/** Màn Nhật ký (mục 2.7): 100 sự kiện gần nhất trong event_log, mới trước, chia theo ngày. */
export function NhatKyPage() {
  const [list, setList] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<JournalEntry[]>("GET", "/journal")
      .then(setList)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const rows = (list ?? []).flatMap((e) => {
    const line = journalLine(e);
    return line ? [{ e, line }] : [];
  });
  let lastDay = "";

  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="m-0 text-3xl text-gold">
        <Link to="/" className="text-muted no-underline" aria-label="Quay lại Động phủ">
          ‹{" "}
        </Link>
        Nhật ký
      </h1>
      {error ? <Card className="text-lg text-[#f87171]">{error}</Card> : null}
      {!list && !error ? <p className="m-0 text-lg text-muted">Đang tải…</p> : null}
      {list && rows.length === 0 ? (
        <p className="m-0 text-lg text-muted">Chưa có gì để ghi.</p>
      ) : null}
      <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Sự kiện gần nhất">
        {rows.map(({ e, line }) => {
          const day = dayOf(e.createdAt);
          const header = day !== lastDay;
          lastDay = day;
          return (
            <li key={e.id} className="flex flex-col gap-1">
              {header ? (
                <h2 className="m-0 mt-2 text-xl text-muted first-letter:uppercase">{day}</h2>
              ) : null}
              <Card className="flex gap-3 text-lg">
                <span className="shrink-0 text-muted">{timeOf(e.createdAt)}</span>
                <span className="min-w-0">
                  <span className={TONE[line.tone]}>{line.text}</span>
                  {line.detail ? (
                    <span className="block text-base text-gold">{line.detail}</span>
                  ) : null}
                </span>
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
