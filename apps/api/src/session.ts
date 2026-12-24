import { AsyncLocalStorage } from "node:async_hooks";
import { eq, isNull, type SQL } from "drizzle-orm";
import { players } from "./db/schema.ts";

/**
 * Người đang gọi API. `accountId` là null với phiên mật khẩu cũ: phiên đó chỉ thấy hồ sơ gốc,
 * tạo từ trước khi có tài khoản và chưa nối Gmail.
 */
export interface Session {
  readonly accountId: string | null;
}

const store = new AsyncLocalStorage<Session>();

/** Chạy `fn` với tư cách một người chơi. Route nào dưới /api/v1 cũng đã được bọc sẵn. */
export const runAs = <T>(session: Session, fn: () => T): T => store.run(session, fn);

/** Không có phiên thì ném lỗi, để code quên bọc bị hỏng chứ không đọc nhầm dữ liệu người khác. */
export function currentSession(): Session {
  const s = store.getStore();
  if (!s) throw new Error("truy vấn người chơi ngoài một phiên đăng nhập");
  return s;
}

/** Điều kiện chọn đúng hồ sơ của người đang gọi. Mọi câu đọc bảng players phải có điều kiện này. */
export function ownPlayer(): SQL {
  const { accountId } = currentSession();
  return accountId === null ? isNull(players.accountId) : eq(players.accountId, accountId);
}
