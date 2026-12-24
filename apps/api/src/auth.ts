import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "tt_session";
export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

const sha256 = (s: string) => createHash("sha256").update(s).digest();

/**
 * Phiên không lưu trong DB: cookie là `hạn.chữ ký`, ký bằng khóa suy ra từ mật khẩu.
 * Đổi APP_PASSWORD thì mọi phiên cũ hết hiệu lực.
 */
export class Auth {
  private readonly passwordHash: Buffer;
  private readonly key: Buffer;

  constructor(password: string) {
    this.passwordHash = sha256(password);
    this.key = sha256(`tt-session-v1|${password}`);
  }

  checkPassword(input: string): boolean {
    return timingSafeEqual(sha256(input), this.passwordHash);
  }

  issue(nowMs: number): { token: string; maxAgeSec: number } {
    const exp = nowMs + SESSION_MS;
    return { token: `${exp}.${this.sign(exp)}`, maxAgeSec: SESSION_MS / 1000 };
  }

  verify(token: string | undefined, nowMs: number): boolean {
    if (!token) return false;
    const [expText, sig, ...rest] = token.split(".");
    if (rest.length > 0 || !expText || !sig || !/^\d{1,15}$/.test(expText)) return false;
    const exp = Number(expText);
    if (exp <= nowMs) return false;
    const expected = Buffer.from(this.sign(exp));
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private sign(exp: number): string {
    return createHmac("sha256", this.key).update(String(exp)).digest("base64url");
  }
}

/** Chặn dò mật khẩu: một địa chỉ sai quá `max` lần trong `windowMs` thì khóa riêng địa chỉ đó tới hết cửa sổ. */
export class LoginThrottle {
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly max = 5,
    private readonly windowMs = 60_000,
  ) {}

  blocked(ip: string, nowMs: number): boolean {
    return this.recent(ip, nowMs).length >= this.max;
  }

  fail(ip: string, nowMs: number): void {
    // Dọn địa chỉ đã hết cửa sổ, để bộ nhớ không phình theo số địa chỉ từng thử.
    for (const key of this.failures.keys())
      if (this.recent(key, nowMs).length === 0) this.failures.delete(key);
    this.failures.set(ip, [...this.recent(ip, nowMs), nowMs]);
  }

  reset(ip: string): void {
    this.failures.delete(ip);
  }

  private recent(ip: string, nowMs: number): number[] {
    return (this.failures.get(ip) ?? []).filter((t) => nowMs - t < this.windowMs);
  }
}
