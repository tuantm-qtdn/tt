import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createDb } from "./db/client.ts";
import { Auth } from "./auth.ts";
import { googleRedirectUri, loadEnv } from "./env.ts";
import { GoogleAuth } from "./google.ts";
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
    google:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? new GoogleAuth({
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            redirectUri: googleRedirectUri(env),
          })
        : null,
    behindCloudflare: env.RENDER_EXTERNAL_URL !== undefined,
    secureCookie: env.NODE_ENV === "production",
    now: () => Date.now(),
    seed: newSeed,
    devRoutes: env.NODE_ENV === "development",
  },
});
if (env.NODE_ENV === "development")
  app.log.warn("NODE_ENV=development: bật POST /api/v1/dev/grant. Bản deploy phải đặt production.");
if (!env.APP_PASSWORD)
  app.log.warn("APP_PASSWORD chưa đặt hoặc ngắn hơn 8 ký tự: không mở được hồ sơ gốc.");
if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
  app.log.info(`Đăng nhập Google: bật, địa chỉ trả về ${googleRedirectUri(env)}`);
else app.log.warn("Chưa đặt GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET: không có đăng nhập Google.");

const shutdown = async () => {
  await app.close();
  await database.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
