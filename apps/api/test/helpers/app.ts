import { Auth, SESSION_COOKIE } from "../../src/auth.ts";
import type { Db } from "../../src/db/client.ts";
import { buildServer } from "../../src/server.ts";

export const PASSWORD = "mat-khau-thu";

/** Server thật trên database test, đã đăng nhập sẵn. */
export async function loggedInClient(
  db: Db,
  opts: { devRoutes?: boolean; now?: () => number } = {},
) {
  let seedNo = 0;
  const forced: string[] = [];
  const app = buildServer({
    pingDb: async () => {},
    api: {
      db,
      auth: new Auth(PASSWORD),
      secureCookie: false,
      checkRunClock: false,
      rateLimit: false,
      now: opts.now ?? (() => Date.now()),
      seed: () => forced.shift() ?? `seed-${++seedNo}`,
      devRoutes: opts.devRoutes ?? false,
    },
  });
  const login = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { password: PASSWORD },
  });
  const cookie = login.cookies.find((c) => c.name === SESSION_COOKIE)?.value ?? "";
  const call = (method: "GET" | "POST", url: string, body?: object) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      ...(body ? { payload: body } : {}),
      headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
    });
  /** Seed cho lệnh kế tiếp, để test kết quả ngẫu nhiên cố định. */
  call.nextSeed = (seed: string) => forced.push(seed);
  return call;
}
