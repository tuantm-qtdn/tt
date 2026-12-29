import { useState } from "react";
import { GOOGLE_LINK, loginErrorText, useAccount } from "../api/account.ts";
import { api } from "../api/client.ts";
import { useGame } from "../api/game.tsx";
import { forgetCharacter } from "../app/selected-character.ts";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { Section } from "../components/ui/Kit.tsx";
import { GoogleLink } from "../components/ui/GoogleLink.tsx";

export function LogoutButton() {
  const { refresh } = useGame();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logout = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/auth/logout");
      forgetCharacter();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button disabled={busy} onClick={() => void logout()}>
        Đăng xuất
      </Button>
      {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
    </>
  );
}

/** Tài khoản trong Cài đặt: Gmail đang dùng, hoặc nút nối Gmail cho hồ sơ mật khẩu cũ. */
export function AccountSection() {
  const account = useAccount();
  const error = loginErrorText(location.search);
  return (
    <section aria-label="Tài khoản" className="flex flex-col gap-2">
      <Section title="Tài khoản" />
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#f87171]">
          {error}
        </p>
      ) : null}
      {account?.kind === "google" ? (
        <p className="m-0 break-words text-base leading-tight text-muted">
          Đang đăng nhập bằng {account.email ?? "Google"}. Người chơi khác không thấy email này.
        </p>
      ) : null}
      {account?.kind === "password" ? (
        <>
          <p className="m-0 text-lg text-muted">
            Hồ sơ này đang mở bằng mật khẩu cũ.
            {account.canLink
              ? " Nối Gmail thì giữ nguyên tiến trình, và từ đó chỉ Gmail ấy vào được hồ sơ."
              : ""}
          </p>
          {account.canLink ? <GoogleLink href={GOOGLE_LINK}>Nối Gmail</GoogleLink> : null}
        </>
      ) : null}
      <LogoutButton />
    </section>
  );
}

/** Nhắc ở Động phủ cho tới khi hồ sơ mật khẩu cũ được nối Gmail. */
export function AccountBanner() {
  const account = useAccount();
  if (account?.kind !== "password" || !account.canLink) return null;
  return (
    <Card className="flex flex-col gap-2 text-lg [--px-c:var(--color-gold)]">
      <span>Nối Gmail để hồ sơ này là của riêng bạn. Tiến trình giữ nguyên.</span>
      <GoogleLink href={GOOGLE_LINK}>Nối Gmail</GoogleLink>
    </Card>
  );
}
