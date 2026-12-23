import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export function createDb(url: string) {
  const client = postgres(url, { max: 5, onnotice: () => {} });
  const db = drizzle(client, { schema });
  return {
    db,
    ping: async (): Promise<void> => {
      await db.execute(sql`select 1`);
    },
    close: async (): Promise<void> => {
      await client.end();
    },
  };
}

export type Database = ReturnType<typeof createDb>;
export type Db = Database["db"];
