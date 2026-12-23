import { loadEnv } from "../env.ts";
import { runMigrations } from "./migrate.ts";

await runMigrations(loadEnv().DATABASE_URL);
console.log("Migration xong.");
