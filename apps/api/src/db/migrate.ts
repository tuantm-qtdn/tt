import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { loadEnv } from "../env.ts";

// Chạy lại nhiều lần vẫn an toàn: drizzle chỉ áp các migration chưa có trong bảng __drizzle_migrations.
const env = loadEnv();
const client = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), {
    migrationsFolder: fileURLToPath(new URL("./migrations", import.meta.url)),
  });
  console.log("Migration xong.");
} finally {
  await client.end();
}
