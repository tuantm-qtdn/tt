import type { GameState } from "@tt/shared";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "./client.ts";

export type Player = NonNullable<GameState["player"]>;

type Status =
  | { kind: "loading" }
  | { kind: "login" }
  | { kind: "offline"; message: string }
  | { kind: "ready"; player: Player | null };

interface GameContextValue {
  status: Status;
  /** Gọi lại GET /state (mục 2.3: sau mỗi lệnh). */
  refresh: () => Promise<void>;
  /** Thay trạng thái bằng bản server vừa trả, khỏi gọi lại. */
  setState: (s: GameState) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  const setState = useCallback(
    (s: GameState) => setStatus({ kind: "ready", player: s.player }),
    [],
  );

  const refresh = useCallback(async () => {
    try {
      setState(await api<GameState>("GET", "/state"));
    } catch (e) {
      if (e instanceof ApiError && e.code === "UNAUTHORIZED") setStatus({ kind: "login" });
      else setStatus({ kind: "offline", message: e instanceof Error ? e.message : String(e) });
    }
  }, [setState]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return <GameContext value={{ status, refresh, setState }}>{children}</GameContext>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame cần GameProvider");
  return ctx;
}

/** Người chơi đã tải xong, hoặc null nếu chưa đăng nhập hay chưa có hồ sơ. */
export function usePlayer(): Player | null {
  const { status } = useGame();
  return status.kind === "ready" ? status.player : null;
}
