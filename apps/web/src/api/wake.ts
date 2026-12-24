import { ApiError } from "./client.ts";

/** Máy chủ miễn phí ngủ khi vắng người. Lần gọi đầu có khi phải chờ hơn một phút. */
const GIVE_UP_MS = 150_000;
const RETRY_MS = 3_000;

/** Cổng của nơi đặt máy chủ trả lỗi này khi máy chủ chưa dậy; mất mạng thật thì `status` là 0. */
const stillWaking = (e: unknown): boolean =>
  e instanceof ApiError && [502, 503, 504].includes(e.status);

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Gọi lại tới khi máy chủ dậy. Lỗi khác, hoặc chờ quá lâu, thì ném lỗi ra ngay. */
export async function untilAwake<T>(call: () => Promise<T>, wait = sleep): Promise<T> {
  const until = Date.now() + GIVE_UP_MS;
  for (;;) {
    try {
      return await call();
    } catch (e) {
      if (!stillWaking(e) || Date.now() + RETRY_MS > until) throw e;
      await wait(RETRY_MS);
    }
  }
}
