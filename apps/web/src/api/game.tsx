import type { Fresh, GameState } from "@tt/shared";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { api, ApiError, request } from "./client.ts";
import { bagStillFits, setInventory } from "./inventory.ts";
import { untilAwake } from "./wake.ts";

export type Player = NonNullable<GameState["player"]>;

type Status =
  | { kind: "loading" }
  | { kind: "login" }
  | { kind: "offline"; message: string }
  | { kind: "ready"; player: Player | null };

interface GameContextValue {
  status: Status;
  /** Lần tải gần nhất hỏng nên hồ sơ đang hiện có thể đã cũ. */
  stale: boolean;
  /** Mở game từ đầu: hiện màn chờ và đợi máy chủ dậy. */
  open: () => Promise<void>;
  /** Gọi lại GET /state (mục 2.3: sau mỗi lệnh). */
  refresh: () => Promise<void>;
  /** Thay trạng thái bằng bản server vừa trả, khỏi gọi lại. */
  setState: (s: GameState) => void;
  /** Gửi một lệnh rồi cập nhật hồ sơ, xong mới trả kết quả. Chỉ tốn một vòng tới máy chủ. */
  act: <T>(path: string, body?: unknown, opts?: ActOptions) => Promise<T>;
}

export interface ActOptions {
  /** Lệnh làm đổi túi đồ: tải luôn túi mới. */
  items?: boolean;
  /** Chờ xong việc này (hoạt ảnh) mới cập nhật hồ sơ. */
  after?: Promise<unknown>;
}

const getState = () => api<GameState>("GET", "/state");

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  const [stale, setStale] = useState(false);

  const setState = useCallback((s: GameState) => {
    setStale(false);
    setStatus({ kind: "ready", player: s.player });
  }, []);

  const load = useCallback(
    async (call: () => Promise<GameState>) => {
      try {
        setState(await call());
      } catch (e) {
        if (e instanceof ApiError && e.code === "UNAUTHORIZED") setStatus({ kind: "login" });
        else {
          // Đã có hồ sơ thì giữ màn đang xem: mạng rớt một nhịp không đáng mất chỗ đang làm dở.
          setStale(true);
          const message = e instanceof Error ? e.message : String(e);
          setStatus((now) => (now.kind === "ready" ? now : { kind: "offline", message }));
        }
      }
    },
    [setState],
  );
  const refresh = useCallback(() => load(getState), [load]);
  const open = useCallback(() => {
    setStatus({ kind: "loading" });
    return load(() => untilAwake(getState));
  }, [load]);

  const act = useCallback(
    async <T,>(path: string, body?: unknown, opts: ActOptions = {}): Promise<T> => {
      const want: Fresh = opts.items ? "state,items" : "state";
      const [r] = await Promise.all([request<T>("POST", path, body, want), opts.after]);
      const { state, items } = r;
      if (!state || (opts.items && !items)) {
        // Hồ sơ đổi thì thanh dưới tự tải lại túi đồ.
        await refresh();
        return r.data;
      }
      if (state.player) bagStillFits(state.player);
      // Túi và hồ sơ vào cùng một lần vẽ.
      flushSync(() => {
        if (items) setInventory(items);
        setState(state);
      });
      return r.data;
    },
    [refresh, setState],
  );

  useEffect(() => {
    void open();
  }, [open]);

  // Có mạng lại thì tự tải lại, khỏi chờ bấm.
  useEffect(() => {
    if (!stale || status.kind !== "ready") return;
    const again = () => void refresh();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [stale, status.kind, refresh]);

  return (
    <GameContext value={{ status, stale, open, refresh, setState, act }}>{children}</GameContext>
  );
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
