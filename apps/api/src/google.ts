import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** Phải trùng từng ký tự với địa chỉ khai trong Google Cloud. */
  redirectUri: string;
  /** Test thay bằng Google giả. */
  fetch?: typeof fetch;
}

export interface GoogleUser {
  /** Mã cố định của tài khoản Google; email có thể đổi nên không dùng để nhận người. */
  sub: string;
  email: string | null;
}

/** Bí mật của một lần đăng nhập, giữ trong cookie của trình duyệt đã bấm nút. */
export interface LoginAttempt {
  state: string;
  nonce: string;
  verifier: string;
  /** Nối Gmail vào hồ sơ mật khẩu đang mở, thay vì đăng nhập thường. */
  link: boolean;
}

const Claims = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1),
  email: z.string().optional(),
});

const random = () => randomBytes(32).toString("base64url");

export const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Đăng nhập Google kiểu máy chủ (authorization code, có PKCE). */
export class GoogleAuth {
  constructor(private readonly config: GoogleConfig) {}

  begin(link: boolean): { url: string; attempt: LoginAttempt } {
    const attempt = { state: random(), nonce: random(), verifier: random(), link };
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: "code",
      scope: "openid email",
      state: attempt.state,
      nonce: attempt.nonce,
      code_challenge: createHash("sha256").update(attempt.verifier).digest("base64url"),
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return { url: url.toString(), attempt };
  }

  /** Đổi mã lấy danh tính. Ném lỗi nếu Google từ chối hoặc thông tin không khớp lần đăng nhập này. */
  async finish(code: string, attempt: LoginAttempt, nowMs: number): Promise<GoogleUser> {
    const res = await (this.config.fetch ?? fetch)(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        code,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        redirect_uri: this.config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: attempt.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Mã lỗi của Google (vd invalid_client) không chứa bí mật, cần cho log.
      const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
      throw new Error(`Google từ chối đổi mã: ${res.status} ${String(body?.error ?? "")}`);
    }
    const { id_token } = z.object({ id_token: z.string() }).parse(await res.json());
    // Token nhận thẳng từ Google qua TLS nên không cần kiểm chữ ký (OpenID Connect Core 3.1.3.7).
    const payload = id_token.split(".")[1] ?? "";
    const c = Claims.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    if (!ISSUERS.includes(c.iss)) throw new Error("id_token sai nơi phát hành");
    if (c.aud !== this.config.clientId) throw new Error("id_token cấp cho ứng dụng khác");
    if (c.exp * 1000 <= nowMs) throw new Error("id_token hết hạn");
    if (!safeEqual(c.nonce, attempt.nonce)) throw new Error("id_token không khớp lần đăng nhập");
    return { sub: c.sub, email: c.email ?? null };
  }
}

/** Cookie của lần đăng nhập đang dở: `state.nonce.verifier.link`. */
export const packAttempt = (a: LoginAttempt): string =>
  [a.state, a.nonce, a.verifier, a.link ? "1" : "0"].join(".");

export function unpackAttempt(raw: string | undefined): LoginAttempt | null {
  const [state, nonce, verifier, link, ...rest] = (raw ?? "").split(".");
  if (!state || !nonce || !verifier || !link || rest.length > 0) return null;
  return { state, nonce, verifier, link: link === "1" };
}
