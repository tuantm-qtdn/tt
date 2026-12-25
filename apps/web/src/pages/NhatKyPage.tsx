import type { JournalEntry } from "@tt/shared";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client.ts";
import { Modal } from "../components/ui/Modal.tsx";
import { PagedGrid } from "../components/ui/PagedGrid.tsx";
import { Screen } from "../components/ui/Screen.tsx";
import { TabRow } from "../components/ui/TabRow.tsx";
import { JOURNAL_GROUPS, type JournalRow, journalRows, type Tone } from "./journal-text.ts";

const TONE: Record<Tone, string> = {
  gold: "text-gold",
  jade: "text-jade",
  red: "text-[#f87171]",
  text: "text-text",
};

const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", { weekday: "long", day: "numeric", month: "numeric" });
const shortDay = (iso: string) =>
  new Date(iso).toLocaleDateString("vi-VN", { day: "numeric", month: "numeric" });
const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

const TABS = [{ id: "all", name: "Tất cả" }, ...JOURNAL_GROUPS] as const;

/** Màn Nhật ký (mục 2.7): 100 sự kiện gần nhất trong event_log, mới trước, chia theo loại. */
export function NhatKyPage() {
  const [list, setList] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [seen, setSeen] = useState<JournalRow | null>(null);
  useEffect(() => {
    api<JournalEntry[]>("GET", "/journal")
      .then(setList)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  const rows = useMemo(() => journalRows(list ?? []), [list]);
  const shown = tab === "all" ? rows : rows.filter((r) => r.group === tab);

  return (
    <Screen>
      <TabRow label="Loại sự kiện" tabs={TABS} value={tab} onChange={setTab} />
      {error || !list || shown.length === 0 ? (
        <p role="status" className={`m-0 text-lg ${error ? "text-[#f87171]" : "text-muted"}`}>
          {error ?? (list ? "Chưa có gì để ghi." : "Đang tải…")}
        </p>
      ) : (
        <PagedGrid
          key={tab}
          label="Sự kiện gần nhất"
          list={shown}
          cols={1}
          row={74}
          render={(r) => <Entry key={r.id} row={r} onClick={() => setSeen(r)} />}
        />
      )}
      <Modal
        open={seen !== null}
        title={seen ? `${timeOf(seen.at)}, ${dayOf(seen.at)}` : ""}
        onClose={() => setSeen(null)}
      >
        {seen ? (
          <div className="flex flex-col gap-2 text-xl leading-tight">
            <p className={`m-0 ${TONE[seen.line.tone]}`}>{seen.line.text}</p>
            {seen.line.detail ? <p className="m-0 text-lg text-gold">{seen.line.detail}</p> : null}
          </div>
        ) : null}
      </Modal>
    </Screen>
  );
}

/** Một sự kiện, cắt gọn cho vừa ô; bấm để đọc đủ. */
function Entry({ row, onClick }: { row: JournalRow; onClick: () => void }) {
  const { line } = row;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className="px-frame flex min-w-0 items-center gap-3 bg-panel px-3 text-left text-lg leading-none text-text"
    >
      <span className="w-11 shrink-0 text-center text-muted">
        {timeOf(row.at)}
        <span className="mt-1 block text-base leading-none">{shortDay(row.at)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-2 leading-[1.1] ${TONE[line.tone]}`}>{line.text}</span>
        {line.detail ? (
          <span className="mt-0.5 block truncate text-base leading-none text-gold">
            {line.detail}
          </span>
        ) : null}
      </span>
    </button>
  );
}
