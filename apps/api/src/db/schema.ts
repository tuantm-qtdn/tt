import { sql } from "drizzle-orm";
import {
  bigint,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** Số lớn (tu vi, linh thạch) lưu numeric, đọc ra dạng chuỗi để không mất chính xác (mục 2.5). */
const bigAmount = (name: string) => numeric(name, { precision: 40, scale: 0 });

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  spiritRoot: jsonb("spirit_root").notNull(),
  realmLevel: integer("realm_level").notNull().default(0),
  cultivationExp: bigAmount("cultivation_exp").notNull().default("0"),
  pillToxicity: integer("pill_toxicity").notNull().default(0),
  version: integer("version").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const currencies = pgTable(
  "currencies",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    amount: bigAmount("amount").notNull().default("0"),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.code] })],
);

export const eventLog = pgTable(
  "event_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    payload: jsonb("payload")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("event_log_player_created_idx").on(t.playerId, t.createdAt.desc())],
);
