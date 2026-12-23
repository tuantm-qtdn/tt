import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { createDb, type Database } from "../../src/db/client.ts";
import { runMigrations } from "../../src/db/migrate.ts";

/** Có DATABASE_URL (CI luôn có) thì chạy test cần Postgres; không có thì bỏ qua cả nhóm. */
export const DATABASE_URL = process.env.DATABASE_URL;

/** Tạo một database rỗng riêng cho file test, chạy migration, xóa khi xong. */
export async function freshDatabase(): Promise<Database & { drop: () => Promise<void> }> {
  if (!DATABASE_URL) throw new Error("cần DATABASE_URL");
  const name = `tt_test_${randomBytes(4).toString("hex")}`;
  const admin = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${name}`);
  const url = new URL(DATABASE_URL);
  url.pathname = `/${name}`;
  await runMigrations(url.toString());
  const database = createDb(url.toString());
  return {
    ...database,
    drop: async () => {
      await database.close();
      await admin.unsafe(`drop database if exists ${name} with (force)`);
      await admin.end();
    },
  };
}
