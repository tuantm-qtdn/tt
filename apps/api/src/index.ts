import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createDb } from "./db/client.ts";
import { Auth } from "./auth.ts";
import { loadEnv } from "./env.ts";
import { buildServer } from "./server.ts";
import { newSeed } from "./services/player.ts";

const env = loadEnv();
const database = createDb(env.DATABASE_URL);
const webDist = fileURLToPath(new URL("../../web/dist", import.meta.url));
const app = buildServer({
  pingDb: database.ping,
  logger: true,
  webRoot: existsSync(webDist) ? webDist : undefined,
  api: {
    db: database.db,
    auth: env.APP_PASSWORD ? new Auth(env.APP_PASSWORD) : null,
    secureCookie: env.NODE_ENV === "production",
    now: () => Date.now(),
    seed: newSeed,
    devRoutes: env.NODE_ENV === "development",
  },
});
if (env.NODE_ENV === "development")
  app.log.warn("NODE_ENV=development: bật POST /api/v1/dev/grant. Bản deploy phải đặt production.");
if (!env.APP_PASSWORD)
  app.log.warn("APP_PASSWORD chưa đặt hoặc ngắn hơn 8 ký tự: không đăng nhập được vào game.");

const shutdown = async () => {
  await app.close();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
