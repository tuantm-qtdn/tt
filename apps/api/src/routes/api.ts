import {
  AbandonRunRequest,
  ClaimAchievementsRequest,
  ClaimOutfitRequest,
  BreakthroughRequest,
  EquipTechniqueRequest,
  SwapTechniqueRequest,
  BreakTechniqueRequest,
  SwitchPathRequest,
  FRESH_HEADER,
  ChooseDaoSeedRequest,
  CreatePlayerRequest,
  ResetRequest,
  DevGrantRequest,
  EquipPetRequest,
  EquipRequest,
  FeedPetRequest,
  FuseHerbRequest,
  FusePetRequest,
  HatchRequest,
  InventoryQuery,
  LockRequest,
  UnequipRequest,
  LeaderboardQuery,
  type LoginError,
  LoginRequest,
  CraftRequest,
  UsePillRequest,
  LearnTechniqueRequest,
  Id,
  OpenChestRequest,
  SalvageRequest,
  StartRunRequest,
  WearRequest,
} from "@tt/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { type Auth, LoginThrottle, SESSION_COOKIE } from "../auth.ts";
import type { Db } from "../db/client.ts";
import { clientIp, RATE_LIMITS, RateLimiter } from "../rate-limit.ts";
import { AppError } from "../errors.ts";
import { type GoogleAuth, packAttempt, safeEqual, unpackAttempt } from "../google.ts";
import { runAs, type Session } from "../session.ts";
import {
  claimLegacyPlayer,
  closeSession,
  findSession,
  getAccount,
  openSession,
  passwordOpen,
  signIn,
} from "../services/accounts.ts";
import { getLeaderboard } from "../services/leaderboard.ts";
import { createPlayer, loadState } from "../services/player.ts";
import { rerollSpiritRoot } from "../services/spirit-root.ts";
import { chooseDaoSeed, doBreakthrough } from "../services/cultivation.ts";
import {
  enhanceItem,
  equip,
  listInventory,
  salvage,
  setLocked,
  unequip,
} from "../services/inventory.ts";
import { devGrant } from "../services/dev.ts";
import { craftPills, fuseHerbs, usePill } from "../services/alchemy.ts";
import { upgradeFurnace, selectFurnace } from "../services/furnaces.ts";
import { resetMeta, resetTower, upgradeMeta, upgradeTower } from "../services/meta.ts";
import { claimPet, equipPet, feed, fusePet, hatchEggs } from "../services/pets.ts";
import { openMeridian } from "../services/meridians.ts";
import { getRecords, unlockCharacter } from "../services/characters.ts";
import { claimAchievements } from "../services/achievements.ts";
import { claimCosmetic, claimOutfit, wear } from "../services/wardrobe.ts";
import { openChest } from "../services/shop.ts";
import { getJournal } from "../services/journal.ts";
import {
  autoSnapshot,
  clearSnapshots,
  createSnapshot,
  exportSave,
  importSave,
  listSnapshots,
  resetGame,
  restoreSnapshot,
} from "../services/snapshots.ts";
import { endRun, getDaily, startRun } from "../services/runs.ts";
import {
  breakTechnique,
  switchTechniquePath,
  equipTechnique,
  learnTechnique,
  setMainTechnique,
  unequipTechnique,
  upgradeTechnique,
} from "../services/techniques.ts";

export interface ApiDeps {
  db: Db;
  /** Mật khẩu của hồ sơ gốc. null khi chưa đặt APP_PASSWORD: đăng nhập bằng mật khẩu trả 503. */
  auth: Auth | null;
  /** null hoặc bỏ trống khi chưa có OAuth client: không có đăng nhập Google. */
  google?: GoogleAuth | null;
  /** Chỉ test đặt false, để gửi kết quả trận 16 phút mà không phải chờ 16 phút. */
  checkRunClock?: boolean;
  /** Chỉ test đặt false, vì test gửi cả trăm yêu cầu trong một phút. */
  rateLimit?: boolean;
  /** Server đứng sau Cloudflare (Render): lấy địa chỉ người gọi từ CF-Connecting-IP. */
  behindCloudflare?: boolean;
  secureCookie: boolean;
  now: () => number;
  seed: () => string;
  /** Bật POST /dev/grant. Chỉ true khi NODE_ENV=development; ở production route không tồn tại. */
  devRoutes?: boolean;
}

const PUBLIC = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/logout",
  "/api/v1/auth/config",
  "/api/v1/auth/google",
  "/api/v1/auth/google/callback",
]);

const LOGIN = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/google",
  "/api/v1/auth/google/callback",
]);

/** Các route đọc hoặc ghi cả hồ sơ (RATE_LIMITS.heavy). */
const HEAVY =
  /^(POST \/api\/v1\/(snapshots(\/:id\/restore)?|reset|import)|(GET|HEAD) \/api\/v1\/export)$/;

/** Cookie của lần đăng nhập Google đang dở, sống 10 phút. */
const ATTEMPT_COOKIE = "tt_google";
const ATTEMPT_PATH = "/api/v1/auth/google";

declare module "fastify" {
  interface FastifyRequest {
    player: Session | null;
  }
}

function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw new AppError("BAD_REQUEST", 400, "Dữ liệu gửi lên không hợp lệ");
  return r.data;
}

function itemIdParam(id: string): string {
  const r = z.uuid().safeParse(id);
  if (!r.success) throw new AppError("ITEM_NOT_FOUND", 404, "Không có món đồ này");
  return r.data;
}

function techniqueParam(id: string): string {
  const r = Id.safeParse(id);
  if (!r.success) throw new AppError("BAD_REQUEST", 400, "Mã công pháp không hợp lệ");
  return r.data;
}

function runId(id: string): string {
  const r = z.uuid().safeParse(id);
  if (!r.success) throw new AppError("RUN_NOT_FOUND", 404, "Không có trận này");
  return r.data;
}

/** Các route dưới /api/v1 (mục 2.4). */
export function registerApi(app: FastifyInstance, deps: ApiDeps): void {
  const throttle = new LoginThrottle();
  const limiter = new RateLimiter();
  const ipOf = (req: FastifyRequest) => clientIp(req, deps.behindCloudflare ?? false);
  const limit = (reply: FastifyReply, key: string, max: number) => {
    if (deps.rateLimit === false) return;
    const wait = limiter.hit(key, max, deps.now());
    if (wait === 0) return;
    void reply.header("retry-after", wait);
    throw new AppError("TOO_MANY_REQUESTS", 429, `Thao tác quá nhanh, thử lại sau ${wait} giây`);
  };
  const checkClock = { checkClock: deps.checkRunClock ?? true };

  /** Phiên mật khẩu cũ (có dấu chấm) chỉ còn giá trị khi hồ sơ gốc chưa nối Gmail. */
  const passwordSession = async (token: string | undefined): Promise<boolean> =>
    (deps.auth?.verify(token, deps.now()) ?? false) && (await passwordOpen(deps.db));

  const sessionOf = async (token: string | undefined): Promise<Session | null> => {
    if (!token) return null;
    if (token.includes(".")) return (await passwordSession(token)) ? { accountId: null } : null;
    return findSession(deps.db, token, deps.now());
  };

  const ok = <T>(data: T) => ({ ok: true as const, data });

  app.register(
    async (api) => {
      api.decorateRequest("player", null);
      api.addHook("onRequest", async (req, reply) => {
        // Mẫu route chứ không phải req.url, để viết khác đi (%73napshots) vẫn tính là một.
        const path = req.routeOptions.url ?? "";
        limit(reply, `ip:${ipOf(req)}`, RATE_LIMITS.ip);
        if (LOGIN.has(path)) limit(reply, `auth:${ipOf(req)}`, RATE_LIMITS.auth);
        if (PUBLIC.has(path)) return;
        req.player = await sessionOf(req.cookies[SESSION_COOKIE]);
        if (!req.player) throw new AppError("UNAUTHORIZED", 401, "Chưa đăng nhập");
        const who = req.player.accountId ?? "goc";
        limit(reply, `account:${who}`, RATE_LIMITS.account);
        if (HEAVY.test(`${req.method} ${path}`)) limit(reply, `heavy:${who}`, RATE_LIMITS.heavy);
      });

      // Từ đây service biết đang phục vụ ai (session.ts). Dùng done để ngữ cảnh theo tới handler.
      api.addHook("preHandler", (req, _reply, done) => {
        if (req.player) runAs(req.player, done);
        else done();
      });

      // Lệnh xong thì trả luôn dữ liệu mới nếu client xin, để mỗi lần bấm chỉ chờ một vòng mạng.
      api.addHook("preSerialization", async (req, _reply, payload) => {
        const want = req.headers[FRESH_HEADER];
        const done = (payload as { ok?: boolean } | null)?.ok === true;
        if (req.method !== "POST" || !req.player || !done || typeof want !== "string")
          return payload;
        const parts = want.split(",");
        try {
          return await runAs(req.player, async () => ({
            ...(payload as object),
            ...(parts.includes("items") ? { items: await listInventory(deps.db, {}) } : {}),
            ...(parts.includes("state") ? { state: await loadState(deps.db) } : {}),
          }));
        } catch (e) {
          // Lệnh đã ghi xong: vẫn báo thành công, client sẽ tự tải lại.
          req.log.error(e, "không kèm được dữ liệu mới");
          return payload;
        }
      });

      api.setErrorHandler((err, req, reply) => {
        if (err instanceof AppError)
          return reply.code(err.status).send({
            ok: false,
            error: { code: err.code, message: err.message },
          });
        const status = (err as { statusCode?: number }).statusCode;
        if (status && status >= 400 && status < 500)
          return reply
            .code(400)
            .send({ ok: false, error: { code: "BAD_REQUEST", message: "Yêu cầu không hợp lệ" } });
        req.log.error(err);
        return reply
          .code(500)
          .send({ ok: false, error: { code: "INTERNAL", message: "Lỗi máy chủ" } });
      });

      api.post("/auth/login", async (req, reply) => {
        if (!deps.auth) throw new AppError("AUTH_NOT_CONFIGURED", 503, "Server chưa đặt mật khẩu");
        const now = deps.now();
        const ip = ipOf(req);
        if (throttle.blocked(ip, now))
          throw new AppError("TOO_MANY_ATTEMPTS", 429, "Sai quá nhiều lần, thử lại sau 1 phút");
        const { password } = parse(LoginRequest, req.body);
        if (!deps.auth.checkPassword(password)) {
          throttle.fail(ip, now);
          throw new AppError("WRONG_PASSWORD", 401, "Sai mật khẩu");
        }
        throttle.reset(ip);
        if (!(await passwordOpen(deps.db)))
          throw new AppError(
            "UNAUTHORIZED",
            401,
            "Hồ sơ này đã nối Gmail, hãy đăng nhập bằng Google",
          );
        const { token, maxAgeSec } = deps.auth.issue(now);
        setSession(reply, token, maxAgeSec, deps.secureCookie);
        return ok({});
      });

      api.get("/auth/config", async () =>
        ok({
          google: Boolean(deps.google),
          password: deps.auth !== null && (await passwordOpen(deps.db)),
        }),
      );

      // Trình duyệt mở thẳng địa chỉ này; ?noi=1 là nối Gmail vào hồ sơ mật khẩu đang mở.
      api.get<{ Querystring: { noi?: string } }>("/auth/google", async (req, reply) => {
        if (!deps.google)
          throw new AppError("GOOGLE_NOT_CONFIGURED", 503, "Server chưa bật đăng nhập Google");
        const { url, attempt } = deps.google.begin(req.query.noi === "1");
        setAttempt(reply, packAttempt(attempt), 600, deps.secureCookie);
        return reply.header("cache-control", "no-store").redirect(url);
      });

      api.get<{ Querystring: Record<string, unknown> }>(
        "/auth/google/callback",
        async (req, reply) => {
          const attempt = unpackAttempt(req.cookies[ATTEMPT_COOKIE]);
          setAttempt(reply, "", 0, deps.secureCookie);
          void reply.header("cache-control", "no-store");
          const home = attempt?.link ? "/them/cai-dat" : "/";
          const fail = (why: LoginError) => reply.redirect(`${home}?dang-nhap=${why}`);
          const { state, code, error } = req.query;
          if (!deps.google || !attempt || typeof state !== "string") return fail("loi");
          if (!safeEqual(state, attempt.state)) return fail("loi");
          if (error === "access_denied") return fail("huy");
          if (typeof code !== "string") return fail("loi");
          try {
            const user = await deps.google.finish(code, attempt, deps.now());
            const linking = attempt.link && (await passwordSession(req.cookies[SESSION_COOKIE]));
            if (attempt.link && !linking) return fail("loi");
            const accountId = await signIn(deps.db, user, deps.now());
            if (linking) await claimLegacyPlayer(deps.db, accountId);
            const { token, maxAgeSec } = await openSession(deps.db, accountId, deps.now());
            setSession(reply, token, maxAgeSec, deps.secureCookie);
            return reply.redirect(home);
          } catch (e) {
            if (e instanceof AppError && e.code === "PLAYER_EXISTS") return fail("da-co-ho-so");
            req.log.error(e, "đăng nhập Google lỗi");
            return fail("loi");
          }
        },
      );

      api.get("/account", async () => ok(await getAccount(deps.db, Boolean(deps.google))));

      api.get("/leaderboard", async (req) =>
        ok(await getLeaderboard(deps.db, parse(LeaderboardQuery, req.query).board)),
      );

      api.post("/auth/logout", async (req, reply) => {
        const token = req.cookies[SESSION_COOKIE];
        if (token && !token.includes(".")) await closeSession(deps.db, token);
        setSession(reply, "", 0, deps.secureCookie);
        return ok({});
      });

      api.get("/state", async (req) => {
        // Tự sao lưu mỗi ngày (T31); lỗi chỉ ghi log, không làm hỏng /state.
        const [state] = await Promise.all([
          loadState(deps.db),
          autoSnapshot(deps.db, deps.now(), (e) => req.log.error(e, "tự sao lưu lỗi")),
        ]);
        return ok(state);
      });

      api.get("/snapshots", async () => ok(await listSnapshots(deps.db)));
      api.post("/snapshots", async () => ok(await createSnapshot(deps.db, deps.now())));
      api.post("/snapshots/clear", async () => ok(await clearSnapshots(deps.db)));
      api.post<{ Params: { id: string } }>("/snapshots/:id/restore", async (req) => {
        const id = z.uuid().safeParse(req.params.id);
        if (!id.success) throw new AppError("NOT_FOUND", 404, "Không có bản sao lưu này");
        return ok(await restoreSnapshot(deps.db, id.data, deps.now()));
      });
      api.post("/reset", async (req) => {
        const { name } = parse(ResetRequest, req.body);
        await resetGame(deps.db, name, deps.seed(), deps.now());
        return ok(await loadState(deps.db));
      });
      api.get("/export", async (_req, reply) => {
        const save = await exportSave(deps.db, deps.now());
        void reply.header(
          "content-disposition",
          `attachment; filename="tu-tien-${save.createdAt.slice(0, 10)}.json"`,
        );
        return ok(save);
      });
      // File save có thể vượt 1 MB mặc định khi túi đồ lớn.
      api.post("/import", { bodyLimit: 20 * 1024 * 1024 }, async (req) =>
        ok(await importSave(deps.db, req.body, deps.now())),
      );

      api.post("/player", async (req, reply) => {
        const { name } = parse(CreatePlayerRequest, req.body);
        await createPlayer(deps.db, name, deps.seed());
        return reply.code(201).send(ok(await loadState(deps.db)));
      });

      api.post("/characters/:id/spirit-root/reroll", async (req) => {
        const { id } = parse(z.object({ id: Id }), req.params);
        await rerollSpiritRoot(deps.db, id, deps.seed());
        return ok(await loadState(deps.db));
      });

      api.post("/cultivation/breakthrough", async (req) => {
        const body = parse(BreakthroughRequest, req.body);
        const result = await doBreakthrough(deps.db, body, deps.seed());
        return ok({ result, state: await loadState(deps.db) });
      });

      api.post("/cultivation/dao-seed", async (req) => {
        const { characterId, seedId } = parse(ChooseDaoSeedRequest, req.body);
        await chooseDaoSeed(deps.db, characterId, seedId);
        return ok(await loadState(deps.db));
      });

      api.get("/inventory", async (req) => {
        return ok(await listInventory(deps.db, parse(InventoryQuery, req.query)));
      });

      api.post<{ Params: { id: string } }>("/characters/:id/equip", async (req) => {
        const { itemId } = parse(EquipRequest, req.body);
        return ok(await equip(deps.db, req.params.id, itemId));
      });

      api.post<{ Params: { id: string } }>("/characters/:id/unequip", async (req) => {
        const { slot } = parse(UnequipRequest, req.body);
        return ok(await unequip(deps.db, req.params.id, slot));
      });

      api.post<{ Params: { id: string } }>("/items/:id/lock", async (req) => {
        const { locked } = parse(LockRequest, req.body);
        return ok(await setLocked(deps.db, itemIdParam(req.params.id), locked));
      });

      api.post<{ Params: { id: string } }>("/items/:id/enhance", async (req) => {
        return ok(await enhanceItem(deps.db, itemIdParam(req.params.id), deps.seed()));
      });

      api.post("/items/salvage", async (req) => {
        return ok(await salvage(deps.db, parse(SalvageRequest, req.body)));
      });

      api.post("/techniques/learn", async (req) => {
        return ok(await learnTechnique(deps.db, parse(LearnTechniqueRequest, req.body)));
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/equip", async (req) => {
        const { characterId, replace } = parse(SwapTechniqueRequest, req.body);
        return ok(
          await equipTechnique(deps.db, techniqueParam(req.params.id), characterId, replace),
        );
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/unequip", async (req) => {
        const { characterId } = parse(EquipTechniqueRequest, req.body);
        return ok(await unequipTechnique(deps.db, techniqueParam(req.params.id), characterId));
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/main", async (req) => {
        const { characterId } = parse(EquipTechniqueRequest, req.body);
        return ok(await setMainTechnique(deps.db, techniqueParam(req.params.id), characterId));
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/upgrade", async (req) => {
        return ok(await upgradeTechnique(deps.db, techniqueParam(req.params.id)));
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/breakthrough", async (req) => {
        const { path } = parse(BreakTechniqueRequest, req.body);
        return ok(await breakTechnique(deps.db, techniqueParam(req.params.id), path));
      });
      api.post<{ Params: { id: string } }>("/techniques/:id/path", async (req) => {
        const { path } = parse(SwitchPathRequest, req.body);
        return ok(await switchTechniquePath(deps.db, techniqueParam(req.params.id), path));
      });

      api.post("/alchemy/craft", async (req) => {
        return ok(await craftPills(deps.db, parse(CraftRequest, req.body), deps.seed()));
      });
      api.post("/herbs/fuse", async (req) => {
        return ok(await fuseHerbs(deps.db, parse(FuseHerbRequest, req.body)));
      });
      const furnaceId = (params: unknown) => parse(z.object({ id: Id }), params).id;
      api.post("/furnaces/:id/use", async (req) =>
        ok(await selectFurnace(deps.db, furnaceId(req.params))),
      );
      api.post("/furnaces/:id/upgrade", async (req) =>
        ok(await upgradeFurnace(deps.db, furnaceId(req.params))),
      );
      api.post("/pills/use", async (req) => {
        return ok(await usePill(deps.db, parse(UsePillRequest, req.body), deps.seed()));
      });

      api.post("/shop/open", async (req) => {
        return ok(await openChest(deps.db, parse(OpenChestRequest, req.body), deps.seed()));
      });

      api.post("/meta/upgrade", async (req) => {
        const body = parse(z.object({ nodeId: Id }), req.body);
        return ok(await upgradeMeta(deps.db, body.nodeId));
      });
      api.post("/meta/reset", async () => ok(await resetMeta(deps.db)));
      api.post("/tower/upgrade", async (req) => {
        const body = parse(z.object({ nodeId: Id }), req.body);
        return ok(await upgradeTower(deps.db, body.nodeId));
      });
      api.post("/tower/reset", async () => ok(await resetTower(deps.db)));

      api.post("/characters/:id/unlock", async (req) => {
        const { id } = parse(z.object({ id: Id }), req.params);
        return ok(await unlockCharacter(deps.db, id, deps.seed()));
      });

      api.post("/characters/:id/meridians", async (req) => {
        const { id } = parse(z.object({ id: Id }), req.params);
        const body = parse(z.object({ nodeId: Id }), req.body);
        return ok(await openMeridian(deps.db, id, body.nodeId));
      });

      api.post("/characters/:id/wardrobe", async (req) => {
        const { id } = parse(z.object({ id: Id }), req.params);
        return ok(await wear(deps.db, id, parse(WearRequest, req.body)));
      });
      api.post("/characters/:id/wardrobe/claim", async (req) => {
        const { id } = parse(z.object({ id: Id }), req.params);
        return ok(await claimOutfit(deps.db, id, parse(ClaimOutfitRequest, req.body).itemId));
      });
      api.post("/auras/:id/claim", async (req) =>
        ok(await claimCosmetic(deps.db, parse(z.object({ id: Id }), req.params).id)),
      );

      const petId = (params: unknown) => parse(z.object({ id: Id }), params).id;
      api.post("/pets/hatch", async (req) =>
        ok(await hatchEggs(deps.db, parse(HatchRequest, req.body), deps.seed())),
      );
      api.post("/pets/:id/claim", async (req) => ok(await claimPet(deps.db, petId(req.params))));
      api.post("/pets/:id/equip", async (req) =>
        ok(await equipPet(deps.db, petId(req.params), parse(EquipPetRequest, req.body).slot)),
      );
      api.post("/pets/:id/fuse", async (req) =>
        ok(await fusePet(deps.db, petId(req.params), parse(FusePetRequest, req.body).quality)),
      );
      api.post("/pets/:id/feed", async (req) =>
        ok(await feed(deps.db, petId(req.params), parse(FeedPetRequest, req.body))),
      );

      if (deps.devRoutes)
        api.post("/dev/grant", async (req) => {
          return ok(await devGrant(deps.db, parse(DevGrantRequest, req.body ?? {}), deps.seed()));
        });

      api.post("/runs", async (req, reply) => {
        const body = parse(StartRunRequest, req.body);
        return reply.code(201).send(ok(await startRun(deps.db, body, deps.seed(), deps.now())));
      });

      api.post("/achievements/claim", async (req) => {
        return ok(await claimAchievements(deps.db, parse(ClaimAchievementsRequest, req.body)));
      });

      api.get("/journal", async () => ok(await getJournal(deps.db)));

      api.get("/records", async () => ok(await getRecords(deps.db)));

      api.get("/daily", async () => ok(await getDaily(deps.db, deps.now())));

      api.post<{ Params: { id: string } }>("/runs/:id/finish", async (req) => {
        const body = parse(z.object({ result: z.unknown() }), req.body);
        return ok(
          await endRun(
            deps.db,
            runId(req.params.id),
            { kind: "finish", result: body.result },
            checkClock,
          ),
        );
      });

      api.post<{ Params: { id: string } }>("/runs/:id/abandon", async (req) => {
        const body = parse(AbandonRunRequest, req.body);
        return ok(
          await endRun(
            deps.db,
            runId(req.params.id),
            { kind: "abandon", result: body.result },
            checkClock,
          ),
        );
      });
    },
    { prefix: "/api/v1" },
  );
}

function setSession(reply: FastifyReply, token: string, maxAge: number, secure: boolean) {
  reply.setCookie(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge,
  });
}

function setAttempt(reply: FastifyReply, value: string, maxAge: number, secure: boolean) {
  reply.setCookie(ATTEMPT_COOKIE, value, {
    path: ATTEMPT_PATH,
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge,
  });
}
