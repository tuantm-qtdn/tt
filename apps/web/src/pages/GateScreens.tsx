import { ELEMENTS, type GameState, spiritRootInfo } from "@tt/shared";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { api, ApiError } from "../api/client.ts";
import { useGame } from "../api/game.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { SmallIcon } from "../components/ui/SheetIcon.tsx";

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 p-5">
      <h1 className="m-0 text-3xl text-gold">{title}</h1>
      {children}
    </div>
  );
}

export function LoginScreen() {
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
    <Shell title="Nhập động phủ">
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
        {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
        <Button type="submit" variant="primary" disabled={busy || !password}>
          Vào
        </Button>
      </form>
      <PracticeLink />
    </Shell>
  );
}

export function OfflineScreen({ message }: { message: string }) {
  const { refresh } = useGame();
  return (
    <Shell title="Mất liên lạc">
      <p className="m-0 text-lg text-muted">{message}</p>
      <Button variant="primary" onClick={() => void refresh()}>
        Thử lại
      </Button>
      <PracticeLink />
    </Shell>
  );
}

function PracticeLink() {
  return (
    <Link to="/run?practice" className="text-lg text-muted">
      Chơi thử một trận (không lưu)
    </Link>
  );
}

export function RootView({ elements }: { elements: readonly string[] }) {
  const info = spiritRootInfo({ elements: elements as never });
  return (
    <span>
      <span className="text-gold">{info.name}</span>{" "}
      {elements.map((id) => {
        const el = ELEMENTS.find((e) => e.id === id);
        return (
          <span key={id} style={{ color: el?.color }}>
            <SmallIcon icon={`he-${id}`} /> {el?.name}{" "}
          </span>
        );
      })}
      <span className="text-muted">· tu vi ×{info.cultivationMultiplier}</span>
    </span>
  );
}

/** Tạo hồ sơ, rồi xem linh căn và roll lại trước trận đầu (mục 1.2). */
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
      <p className="m-0 text-lg text-muted">
        Đặt đạo hiệu. Linh căn sẽ được định khi tạo, roll lại được 3 lần trước trận đầu.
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
        {error ? <p className="m-0 text-lg text-[#f87171]">{error}</p> : null}
        <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
          Tạo hồ sơ
        </Button>
      </form>
      <Card className="text-lg text-muted">
        Thiên linh căn (1 hệ) tu nhanh gấp đôi, Ngũ linh căn (5 hệ) chỉ ×0,6.
      </Card>
    </Shell>
  );
}
