import { readdirSync, readFileSync } from "node:fs";
import type { RunResult } from "@tt/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Auth, SESSION_COOKIE } from "../src/auth.ts";
import { accounts, characters, players, runs, zoneProgress } from "../src/db/schema.ts";
import { googleRedirectUri, loadEnv } from "../src/env.ts";
import { GoogleAuth } from "../src/google.ts";
import { buildServer } from "../src/server.ts";
import { DATABASE_URL, freshDatabase } from "./helpers/db.ts";

const PASSWORD = "mat-khau-thu";
const CLIENT = "client-thu";
const dead: RunResult = {
  status: "dead",
  survivedSec: 300,
  kills: 400,
  elitesKilled: 1,
  bossKilled: false,
  chestsOpened: 1,
  level: 12,
  finalSkills: [{ id: "ngu-kiem", level: 5 }],
  damageBySkill: { "ngu-kiem": 12000 },
};

describe("đường dẫn và truy vấn", () => {
  it("địa chỉ Google trả về lấy từ PUBLIC_URL, rồi tới địa chỉ Render cấp", () => {
    const base = { DATABASE_URL: "postgres://a:b@localhost:5432/c", PUBLIC_URL: "" };
    expect(googleRedirectUri(loadEnv({ ...base, RENDER_EXTERNAL_URL: "https://x.test" }))).toBe(
      "https://x.test/api/v1/auth/google/callback",
    );
  });

  it("mọi câu đọc bảng players đều giới hạn theo người đang gọi", () => {
    const dir = new URL("../src/services/", import.meta.url);
    for (const f of readdirSync(dir)) {
      const src = readFileSync(new URL(f, dir), "utf8");
      for (const m of src.matchAll(/from\(players\)\s*(\.where\((\w+)\()?/g))
        // eq: accounts.ts tìm hồ sơ theo mã tài khoản vừa xác thực.
        expect([`${f}: ownPlayer`, "accounts.ts: eq"]).toContain(`${f}: ${m[2]}`);
    }
  });
});

describe.skipIf(!DATABASE_URL)("tài khoản Google và bảng xếp hạng", () => {
  let database: Awaited<ReturnType<typeof freshDatabase>>;
  let app: ReturnType<typeof buildServer>;
  let seedNo = 0;
  /** Google giả: mã đăng nhập chính là `sub`, nonce lấy từ lần bấm nút gần nhất. */
  let nonce = "";
  let claims: Record<string, unknown> = {};

  const fakeGoogle = async (_url: unknown, init?: RequestInit) => {
    const body = init?.body as URLSearchParams;
    const payload = {
      iss: "https://accounts.google.com",
      aud: CLIENT,
      exp: Date.now() / 1000 + 600,
      nonce,
      sub: body.get("code"),
      email: `${body.get("code")}@gmail.test`,
      ...claims,
    };
    const token = `x.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.y`;
    return new Response(JSON.stringify({ id_token: token }));
  };

  const get = (url: string, cookies: Record<string, string> = {}) =>
    app.inject({ method: "GET", url: `/api/v1${url}`, cookies });

  /** Đi trọn vòng đăng nhập. Trả về cookie phiên (rỗng nếu không vào được) và nơi được đưa tới. */
  const google = async (sub: string, opts: { link?: string; state?: string } = {}) => {
    const old = opts.link ? { [SESSION_COOKIE]: opts.link } : {};
    const start = await get(`/auth/google${opts.link ? "?noi=1" : ""}`, old);
    const url = new URL(start.headers.location as string);
    nonce = url.searchParams.get("nonce") ?? "";
    const attempt = start.cookies.find((c) => c.name === "tt_google")!.value;
    const state = opts.state ?? url.searchParams.get("state");
    const back = await get(`/auth/google/callback?code=${sub}&state=${state}`, {
      ...old,
      tt_google: attempt,
    });
    return {
      token: back.cookies.find((c) => c.name === SESSION_COOKIE)?.value ?? "",
      to: back.headers.location,
    };
  };
  const as = (token: string) => (method: "GET" | "POST", url: string, body?: object) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      cookies: { [SESSION_COOKIE]: token },
      ...(body ? { payload: body } : {}),
    });
  const login = async (password: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { password },
    });
    return { res, token: res.cookies.find((c) => c.name === SESSION_COOKIE)?.value ?? "" };
  };
  const player = async (token: string) =>
    (await as(token)("GET", "/state")).json().data.player as {
      name: string;
      activeRun: { id: string } | null;
    } | null;

  let an = "";
  let binh = "";

  beforeAll(async () => {
    database = await freshDatabase();
    app = buildServer({
      pingDb: async () => {},
      api: {
        db: database.db,
        auth: new Auth(PASSWORD),
        google: new GoogleAuth({
          clientId: CLIENT,
          clientSecret: "bi-mat",
          redirectUri: "https://x.test/api/v1/auth/google/callback",
          fetch: fakeGoogle as typeof fetch,
        }),
        secureCookie: false,
        now: () => Date.now(),
        seed: () => `seed-${++seedNo}`,
      },
    });
    // Hồ sơ gốc có từ trước khi có tài khoản.
    const { token } = await login(PASSWORD);
    await as(token)("POST", "/player", { name: "Chủ cũ" });
    an = (await google("an")).token;
    binh = (await google("binh")).token;
    await as(an)("POST", "/player", { name: "An" });
    await as(binh)("POST", "/player", { name: "Bình" });
  });
  afterAll(async () => {
    await database?.drop();
  });

  it("người đăng nhập Google đầu tiên không nhận được hồ sơ gốc", async () => {
    const moi = await google("nguoi-la");
    expect(moi.to).toBe("/");
    expect(await player(moi.token)).toBeNull();
    // Đăng nhập lại vẫn là tài khoản cũ.
    expect((await player((await google("an")).token))?.name).toBe("An");
  });

  it("sai state, sai nonce, token của ứng dụng khác hoặc hết hạn đều không vào được", async () => {
    expect(await google("ke-gian", { state: "sai" })).toEqual({ token: "", to: "/?dang-nhap=loi" });
    for (const bad of [{ nonce: "khac" }, { aud: "khac" }, { iss: "https://x" }, { exp: 1 }]) {
      claims = bad;
      expect((await google("ke-gian")).token).toBe("");
    }
    claims = {};
    const rows = await database.db.select().from(accounts).where(eq(accounts.googleSub, "ke-gian"));
    expect(rows).toEqual([]);
  });

  it("nhiều người gọi cùng lúc, ai thấy hồ sơ người nấy", async () => {
    const names = await Promise.all(
      Array.from({ length: 30 }, async (_, i) => (await player(i % 2 ? an : binh))?.name),
    );
    expect(names).toEqual(Array.from({ length: 30 }, (_, i) => (i % 2 ? "An" : "Bình")));
  });

  it("không đụng được trận, bản sao lưu, nhật ký của người khác", async () => {
    const run = (
      await as(an)("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    expect((await player(binh))?.activeRun).toBeNull();
    expect((await as(binh)("POST", `/runs/${run.id}/abandon`, {})).statusCode).toBe(404);
    expect((await player(an))?.activeRun?.id).toBe(run.id);
    expect((await as(an)("POST", `/runs/${run.id}/abandon`, {})).statusCode).toBe(200);

    const snap = (await as(an)("POST", "/snapshots")).json().data;
    const ids = (await as(binh)("GET", "/snapshots")).json().data.map((s: { id: string }) => s.id);
    // /state đã tự sao lưu cho riêng Bình.
    expect(ids).toHaveLength(1);
    expect(ids).not.toContain(snap.id);
    expect((await as(binh)("POST", `/snapshots/${snap.id}/restore`)).statusCode).toBe(404);
    const types = (await as(binh)("GET", "/journal"))
      .json()
      .data.map((e: { type: string }) => e.type);
    expect(types).toEqual(["player.created"]);
  });

  it("khôi phục và chơi lại không làm hồ sơ đổi chủ", async () => {
    const snap = (await as(an)("GET", "/snapshots")).json().data[0];
    expect((await as(an)("POST", `/snapshots/${snap.id}/restore`)).statusCode).toBe(200);
    expect((await player(an))?.name).toBe("An");
    expect((await as(an)("POST", "/reset", { name: "An mới" })).statusCode).toBe(200);
    expect((await player(an))?.name).toBe("An mới");
    expect((await player(binh))?.name).toBe("Bình");
  });

  it("file save: chỉ nhập được file của mình và chưa sửa, không lộ mã tài khoản", async () => {
    const save = (await as(an)("GET", "/export")).json().data;
    expect(save.tables.players[0]).not.toHaveProperty("account_id");
    expect((await as(an)("POST", "/import", save)).statusCode).toBe(200);
    expect((await as(binh)("POST", "/import", save)).json().error.code).toBe("SAVE_NOT_YOURS");
    const cheat = structuredClone(save);
    cheat.tables.characters[0].realm_level = 30;
    expect((await as(an)("POST", "/import", cheat)).json().error.code).toBe("SAVE_NOT_YOURS");
    const unsigned = { ...save, sig: undefined };
    expect((await as(an)("POST", "/import", unsigned)).statusCode).toBe(403);
  });

  it("kết quả báo sống lâu hơn thời gian thật bị từ chối", async () => {
    const run = (
      await as(an)("POST", "/runs", { zoneId: "thanh-van-son", characterId: "kiem-tu" })
    ).json().data;
    const finish = () => as(an)("POST", `/runs/${run.id}/finish`, { result: dead });
    expect((await finish()).json().error.code).toBe("RUN_RESULT_INVALID");
    await database.db
      .update(runs)
      .set({ startedAt: new Date(Date.now() - 301_000) })
      .where(eq(runs.id, run.id));
    expect((await finish()).statusCode).toBe(200);
  });

  it("nối Gmail: đúng hồ sơ gốc, sau đó mật khẩu hết tác dụng", async () => {
    const { token } = await login(PASSWORD);
    expect((await as(token)("GET", "/account")).json().data).toEqual({
      kind: "password",
      canLink: true,
    });
    // Gmail đã có hồ sơ thì không nối được, và không ai mất gì.
    expect(await google("an", { link: token })).toEqual({
      token: "",
      to: "/them/cai-dat?dang-nhap=da-co-ho-so",
    });
    // Không có phiên mật khẩu thì không nối được.
    expect((await google("ke-gian", { link: an })).token).toBe("");
    expect((await player(token))?.name).toBe("Chủ cũ");

    const chu = await google("chu", { link: token });
    expect(chu.to).toBe("/them/cai-dat");
    expect((await player(chu.token))?.name).toBe("Chủ cũ");
    expect((await as(chu.token)("GET", "/account")).json().data.email).toBe("chu@gmail.test");

    expect((await as(token)("GET", "/state")).statusCode).toBe(401);
    expect((await login(PASSWORD)).res.statusCode).toBe(401);
    expect((await get("/auth/config")).json().data).toEqual({ google: true, password: false });
  });

  it("đăng xuất thì phiên hết hiệu lực ở máy chủ", async () => {
    const { token } = await google("binh");
    expect((await as(token)("POST", "/auth/logout")).statusCode).toBe(200);
    expect((await as(token)("GET", "/state")).statusCode).toBe(401);
    expect((await as(binh)("GET", "/state")).statusCode).toBe(200);
  });

  it("bảng xếp hạng: đúng thứ tự, chỉ đạo hiệu và thành tích, không có người chưa chơi", async () => {
    const all = await database.db.select().from(players);
    const id = (name: string) => all.find((p) => p.name === name)!.id;
    const setRealm = (name: string, realmLevel: number, cultivationExp: string) =>
      database.db
        .update(characters)
        .set({ realmLevel, cultivationExp })
        .where(eq(characters.playerId, id(name)));
    await setRealm("An mới", 10, "50");
    await setRealm("Bình", 10, "90");
    await setRealm("Chủ cũ", 0, "0");
    await database.db.insert(zoneProgress).values([
      { playerId: id("An mới"), zoneId: "thanh-van-son", mode: "leo-thap", bestFloor: 10 },
      { playerId: id("An mới"), zoneId: "hac-phong-lam", mode: "leo-thap", bestFloor: 3 },
      { playerId: id("Bình"), zoneId: "thanh-van-son", mode: "leo-thap", bestFloor: 7 },
      { playerId: id("Bình"), zoneId: "thanh-van-son", mode: "vo-tan", bestTimeSec: 700 },
    ]);
    const board = async (b: string) =>
      (await as(an)("GET", `/leaderboard?board=${b}`)).json().data.rows;
    const realm = await board("canh-gioi");
    expect(realm.map((r: { name: string }) => r.name)).toEqual(["Bình", "An mới"]);
    expect(realm[1]).toEqual({
      rank: 2,
      name: "An mới",
      value: 10,
      characterId: "hoa-phap-tu",
      zoneId: null,
      me: true,
    });
    expect((await board("thap")).map((r: { value: number }) => r.value)).toEqual([13, 7]);
    expect(await board("vo-tan")).toMatchObject([
      { rank: 1, name: "Bình", value: 700, zoneId: "thanh-van-son", me: false },
    ]);
    expect((await get("/leaderboard")).statusCode).toBe(401);
    expect((await as(an)("GET", "/leaderboard?board=khac")).statusCode).toBe(400);
  });
});
