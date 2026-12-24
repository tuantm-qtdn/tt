import { createHash, createHmac, randomBytes } from "node:crypto";
import type { AccountView } from "@tt/shared";
import { eq, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { accounts, players, sessions } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { type GoogleUser, safeEqual } from "../google.ts";
import { currentSession, type Session } from "../session.ts";
import { PROFILE_LOCK } from "./player.ts";
import type { Tx } from "./runs.ts";

export const ACCOUNT_SESSION_DAYS = 30;
const SESSION_MS = ACCOUNT_SESSION_DAYS * 24 * 3600_000;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Tìm hoặc tạo tài khoản theo mã Google (đăng ký và đăng nhập là một). */
export async function signIn(db: Db, user: GoogleUser, now: number): Promise<string> {
  const lastLoginAt = new Date(now);
  const [a] = await db
    .insert(accounts)
    .values({ googleSub: user.sub, email: user.email, lastLoginAt })
    .onConflictDoUpdate({ target: accounts.googleSub, set: { email: user.email, lastLoginAt } })
    .returning({ id: accounts.id });
  if (!a) throw new Error("không tạo được tài khoản");
  return a.id;
}

/** Mở phiên mới. Database chỉ giữ mã băm, nên đọc được bảng cũng không giả được phiên. */
export async function openSession(
  db: Db,
  accountId: string,
  now: number,
): Promise<{ token: string; maxAgeSec: number }> {
  const token = randomBytes(32).toString("base64url");
  await db.delete(sessions).where(lte(sessions.expiresAt, new Date(now)));
  await db
    .insert(sessions)
    .values({ tokenHash: hashToken(token), accountId, expiresAt: new Date(now + SESSION_MS) });
  return { token, maxAgeSec: SESSION_MS / 1000 };
}

export async function findSession(db: Db, token: string, now: number): Promise<Session | null> {
  const [s] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
  return s && s.expiresAt.getTime() > now ? { accountId: s.accountId } : null;
}

export async function closeSession(db: Db, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/**
 * Mật khẩu cũ chỉ mở được hồ sơ gốc khi hồ sơ đó chưa nối Gmail (hoặc database còn trống).
 * Nối xong thì mật khẩu và mọi phiên mật khẩu hết tác dụng.
 */
export async function passwordOpen(db: Db): Promise<boolean> {
  const [r] = await db.execute<{ open: boolean }>(sql`
    select exists (select 1 from players where account_id is null)
        or not exists (select 1 from players) as open`);
  return r?.open ?? false;
}

/** Gắn hồ sơ gốc vào một tài khoản Google. Người gọi phải kiểm phiên mật khẩu trước. */
export async function claimLegacyPlayer(db: Db, accountId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${PROFILE_LOCK})`);
    const [mine] = await tx
      .select({ id: players.id })
      .from(players)
      .where(eq(players.accountId, accountId));
    if (mine) throw new AppError("PLAYER_EXISTS", 409, "Gmail này đã có hồ sơ khác");
    const claimed = await tx
      .update(players)
      .set({ accountId })
      .where(isNull(players.accountId))
      .returning({ id: players.id });
    // Hai hồ sơ gốc thì unique index đã chặn; không có hồ sơ nào thì không có gì để nối.
    if (claimed.length === 0) throw new AppError("PLAYER_NOT_FOUND", 404, "Không có hồ sơ để nối");
  });
}

/** GET /account */
export async function getAccount(db: Db, google: boolean): Promise<AccountView> {
  const { accountId } = currentSession();
  if (accountId === null) return { kind: "password", canLink: google };
  const [a] = await db.select().from(accounts).where(eq(accounts.id, accountId));
  return { kind: "google", email: a?.email ?? null };
}

/**
 * Chữ ký của file save, bằng khóa riêng của tài khoản. Nhờ vậy file bị sửa tay hoặc của người khác
 * không nhập được, nếu không thì bảng xếp hạng vô nghĩa. Phiên mật khẩu cũ trả null: không ký.
 */
export async function signSave(tx: Tx, content: object): Promise<string | null> {
  const { accountId } = currentSession();
  if (accountId === null) return null;
  const [a] = await tx
    .select({ key: accounts.saveKey })
    .from(accounts)
    .where(eq(accounts.id, accountId));
  if (!a) throw new Error("phiên trỏ tới tài khoản không còn");
  return createHmac("sha256", a.key).update(JSON.stringify(content)).digest("base64url");
}

/** File xuất ra có `sig` cạnh nội dung; ký lại phần còn lại rồi so. */
export async function checkSaveSignature(tx: Tx, body: unknown): Promise<void> {
  const { sig, ...content } = (body ?? {}) as Record<string, unknown>;
  const expected = await signSave(tx, content);
  if (expected === null) return;
  if (typeof sig !== "string" || !safeEqual(sig, expected))
    throw new AppError(
      "SAVE_NOT_YOURS",
      403,
      "Chỉ nhập được file save do chính tài khoản này tải về và chưa bị sửa",
    );
}
