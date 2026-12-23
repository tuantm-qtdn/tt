import { z } from "zod";

/** Một dòng Nhật ký (mục 2.7): sự kiện trong event_log, giao diện tự viết thành chữ theo type. */
export const JournalEntry = z.object({
  id: z.number().int(),
  type: z.string(),
  createdAt: z.string(),
  payload: z.unknown(),
});
export type JournalEntry = z.infer<typeof JournalEntry>;

/** Loại sự kiện không hiện trong Nhật ký vì quá vụn. */
export const JOURNAL_HIDDEN = ["run.started", "item.equipped", "dev.grant"] as const;
export const JOURNAL_LIMIT = 100;
