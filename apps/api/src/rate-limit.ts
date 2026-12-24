import { isIPv6 } from "node:net";
import type { FastifyRequest } from "fastify";

const WINDOW_MS = 60_000;

/** Số yêu cầu tối đa mỗi phút. Người chơi thật bấm nhanh cũng còn xa các mức này. */
export const RATE_LIMITS = {
  /** Mọi yêu cầu từ một địa chỉ. Nới rộng vì nhiều người dùng 4G chung một địa chỉ. */
  ip: 1200,
  /** Đăng nhập từ một địa chỉ. */
  auth: 30,
  account: 300,
  /** Sao lưu, khôi phục, xuất, nhập, chơi lại: mỗi lần đọc hoặc ghi cả hồ sơ. */
  heavy: 10,
} as const;

/** Đếm theo từng phút, trong bộ nhớ: game chạy một máy chủ. Hết phút thì xóa sạch bộ đếm. */
export class RateLimiter {
  private counts = new Map<string, number>();
  private windowStart = 0;

  /** Ghi một yêu cầu. Trả số giây phải chờ nếu đã quá `max`, 0 nếu được đi tiếp. */
  hit(key: string, max: number, nowMs: number): number {
    if (nowMs - this.windowStart >= WINDOW_MS) {
      this.counts = new Map();
      this.windowStart = nowMs;
    }
    const n = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, n);
    return n > max ? Math.max(1, Math.ceil((this.windowStart + WINDOW_MS - nowMs) / 1000)) : 0;
  }
}

/**
 * Địa chỉ người gọi. Render đứng sau Cloudflare: Cloudflare tự đặt CF-Connecting-IP, còn phần đầu của
 * X-Forwarded-For thì người gọi bịa được. Chỗ khác không tin header nào. IPv6 gộp theo /64, vì một
 * thuê bao có cả dải đó.
 */
export function clientIp(req: Pick<FastifyRequest, "headers" | "ip">, cloudflare: boolean): string {
  const header = req.headers["cf-connecting-ip"];
  const ip = cloudflare && typeof header === "string" ? header : req.ip;
  if (!isIPv6(ip) || ip.includes(".")) return ip;
  const [head = "", tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array<string>(zeros).fill("0"), ...right];
  return groups
    .slice(0, 4)
    .map((g) => parseInt(g, 16).toString(16))
    .join(":");
}
