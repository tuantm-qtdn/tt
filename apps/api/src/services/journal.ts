import { JOURNAL_HIDDEN, JOURNAL_LIMIT, type JournalEntry } from "@tt/shared";
import { and, desc, eq, notInArray } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { eventLog, players } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { ownPlayer } from "../session.ts";

/** GET /journal: 100 sự kiện gần nhất, mới trước. */
export async function getJournal(db: Db): Promise<JournalEntry[]> {
  const [p] = await db.select({ id: players.id }).from(players).where(ownPlayer());
  if (!p) throw new AppError("PLAYER_NOT_FOUND", 404, "Chưa có hồ sơ");
  const rows = await db
    .select()
    .from(eventLog)
    .where(and(eq(eventLog.playerId, p.id), notInArray(eventLog.type, [...JOURNAL_HIDDEN])))
    .orderBy(desc(eventLog.createdAt), desc(eventLog.id))
    .limit(JOURNAL_LIMIT);
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    createdAt: r.createdAt.toISOString(),
    payload: r.payload,
  }));
}
