import { createDb } from "./db/client.ts";
import { loadEnv } from "./env.ts";
import { buildServer } from "./server.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);
const app = buildServer({ pingDb: database.ping, logger: true });

const shutdown = async () => {
  await app.close();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
