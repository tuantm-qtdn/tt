import { PLAIN_LOOK, type AccountView, type AuthConfig, type GameState } from "@tt/shared";
import { type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router";
import { GOOGLE_LOGIN, loginErrorText } from "../api/account.ts";
import { api, ApiError } from "../api/client.ts";
import { useGame } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { GoogleLink } from "../components/ui/GoogleLink.tsx";
import { homeStyle, useSceneZoom } from "../components/ui/Screen.tsx";
import { WornCharacter } from "../components/ui/WornCharacter.tsx";
import { LogoutButton } from "./TaiKhoan.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Màn ngoài cửa: tranh động phủ và tên game ở trên, việc cần làm trong khung ở đáy. */
function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const { ref, zoom } = useSceneZoom<HTMLDivElement>(9);
  return (
    <div
      ref={ref}
      className="-mb-[var(--day)] flex min-h-[calc(100%+var(--day))] flex-col"
      style={homeStyle("kiem-tu", zoom, "0a0d1466")}
    >
      <div className="flex min-h-[230px] flex-1 flex-col items-center justify-center gap-5 px-5 py-8 text-center">
        <p className="m-0 text-[72px] leading-none text-gold [text-shadow:4px_4px_0_#0a0d14,0_0_18px_#0a0d14]">
          Tu Tiên
        </p>
        <span className="mt-14">
          <WornCharacter character="kiem-tu" look={PLAIN_LOOK} zoom={4} />
        </span>
      </div>
      <div className="flex shrink-0 flex-col gap-3 bg-panel px-4 pb-[max(24px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-3px_var(--color-gold)] pad:mx-auto pad:mb-[12dvh] pad:w-[480px] pad:shadow-[0_0_0_2px_var(--color-gold),0_0_0_5px_#0a0d14,0_0_0_7px_var(--color-line)]">
        <h1 className="m-0 text-3xl font-normal leading-none text-gold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

/** Đăng ký và đăng nhập là một: lần đầu vào bằng Gmail thì server tạo tài khoản. */
export function LoginScreen() {
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [error, setError] = useState<string | null>(() => loginErrorText(location.search));
  const [askPassword, setAskPassword] = useState(false);
  useEffect(() => {
    api<AuthConfig>("GET", "/auth/config")
      .then(setConfig)
      .catch((e: unknown) => setError(errText(e)));
  }, []);

  const showPassword = config?.password && (askPassword || !config.google);
  return (
    <Shell title="Nhập động phủ">
      {error ? (
        <p role="alert" className="m-0 text-lg text-[#ff8f85]">
          {error}
        </p>
      ) : null}
      {config?.google ? (
        <>
          <p className="m-0 text-lg leading-tight text-muted">
            Đăng nhập bằng Gmail để lưu tiến trình và có tên trên bảng xếp hạng. Người chơi khác chỉ
            thấy đạo hiệu, không thấy email.
          </p>
          <GoogleLink href={GOOGLE_LOGIN}>Đăng nhập bằng Google</GoogleLink>
          <a href="/rieng-tu.html" className="text-lg text-muted">
            Game lưu gì về bạn?
          </a>
        </>
      ) : null}
      {config && !config.google && !config.password ? (
        <p className="m-0 text-lg leading-tight text-muted">Máy chủ chưa bật cách đăng nhập nào.</p>
      ) : null}
      {showPassword ? (
        <PasswordForm />
      ) : config?.password ? (
        <button
          type="button"
          onClick={() => setAskPassword(true)}
          className="min-h-11 bg-transparent text-left text-lg text-muted underline"
        >
          Tôi có mật khẩu cũ
        </button>
      ) : null}
      <PracticeLink />
    </Shell>
  );
}

function PasswordForm() {
  const { refresh } = useGame();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/auth/login", { password });
      await refresh();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-xl">
        Mật khẩu
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="px-frame min-h-11 bg-panel-2 px-3 text-xl text-text"
        />
      </label>
      {error ? <p className="m-0 text-lg text-[#ff8f85]">{error}</p> : null}
      <Button
        type="submit"
        variant="primary"
        className="min-h-14 text-2xl!"
        disabled={busy || !password}
      >
        Vào
      </Button>
    </form>
  );
}

export function OfflineScreen({ message }: { message: string }) {
  const { open } = useGame();
  return (
    <Shell title="Mất liên lạc">
      <p className="m-0 text-lg leading-tight text-muted">{message}</p>
      <Button variant="primary" className="min-h-14 text-2xl!" onClick={() => void open()}>
        Thử lại
      </Button>
      <PracticeLink />
    </Shell>
  );
}

function PracticeLink() {
  return (
    <Link
      to="/run?practice"
      className="flex min-h-11 items-center justify-center text-lg text-muted"
    >
      Chơi thử một trận (không lưu)
    </Link>
  );
}

/** Chủ hồ sơ gốc lỡ vào bằng Gmail trước: nhắc quay lại, vì tạo hồ sơ mới rồi thì không nối được nữa. */
function OldProfileHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    void Promise.all([api<AuthConfig>("GET", "/auth/config"), api<AccountView>("GET", "/account")])
      .then(([c, a]) => setShow(c.password && a.kind === "google"))
      .catch(() => undefined);
  }, []);
  return (
    <>
      {show ? (
        <p className="m-0 text-lg leading-tight text-muted">
          Đã chơi từ trước bằng mật khẩu? Đừng tạo hồ sơ mới. Hãy đăng xuất, vào bằng mật khẩu cũ,
          rồi nối Gmail trong Cài đặt.
        </p>
      ) : null}
      <LogoutButton />
    </>
  );
}

/** Tạo hồ sơ; linh căn xem và roll lại ở Động phủ (mục 1.2). */
export function CreatePlayerScreen() {
  const { setState } = useGame();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setState(await api<GameState>("POST", "/player", { name }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="Bước vào tiên lộ">
      <p className="m-0 text-lg leading-tight text-muted">
        Đặt đạo hiệu. Mỗi tu sĩ có linh căn riêng, đổi lại được 3 lần trước trận đầu của tu sĩ đó.
      </p>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xl">
          Đạo hiệu
          <input
            value={name}
            maxLength={24}
            onChange={(e) => setName(e.target.value)}
            className="px-frame min-h-11 bg-panel-2 px-3 text-xl text-text"
          />
        </label>
        {error ? <p className="m-0 text-lg text-[#ff8f85]">{error}</p> : null}
        <Button
          type="submit"
          variant="primary"
          className="min-h-14 text-2xl!"
          disabled={busy || !name.trim()}
        >
          Tạo hồ sơ
        </Button>
      </form>
      <p className="px-inset m-0 px-3 py-2 text-base leading-tight text-muted">
        Thiên linh căn (1 hệ) tu nhanh gấp đôi, Ngũ linh căn (5 hệ) chỉ ×0,6. Linh căn cùng hệ với
        tu sĩ thì đánh đau hơn.
      </p>
      <OldProfileHint />
    </Shell>
  );
}
