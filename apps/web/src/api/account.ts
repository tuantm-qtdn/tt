import type { AccountView } from "@tt/shared";
import { useEffect, useState } from "react";
import { api } from "./client.ts";

/** Địa chỉ mở thẳng bằng trình duyệt (không fetch), vì Google cần chuyển cả trang. */
export const GOOGLE_LOGIN = "/api/v1/auth/google";
export const GOOGLE_LINK = `${GOOGLE_LOGIN}?noi=1`;

/** Đang đăng nhập bằng gì; null khi chưa tải xong hoặc lỗi. */
export function useAccount(): AccountView | null {
  const [account, setAccount] = useState<AccountView | null>(null);
  useEffect(() => {
    api<AccountView>("GET", "/account")
      .then(setAccount)
      .catch(() => undefined);
  }, []);
  return account;
}

/** Câu báo lỗi khi Google trả người chơi về với `?dang-nhap=…`; null nếu không có lỗi. */
export function loginErrorText(search: string): string | null {
  switch (new URLSearchParams(search).get("dang-nhap")) {
    case null:
      return null;
    case "huy":
      return "Bạn đã dừng đăng nhập Google.";
    case "da-co-ho-so":
      return "Gmail này đã có hồ sơ khác nên không nối được. Hãy chọn Gmail khác.";
    default:
      return "Đăng nhập Google không thành công. Hãy thử lại.";
  }
}
