import type { ActiveRun, StartRunRequest } from "@tt/shared";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { rememberRun } from "../app/last-run.ts";
import { clearRunLog } from "../game/run-store.ts";
import { useGame } from "./game.tsx";

/** Bắt đầu một trận trên server rồi mở màn trận. Nhật ký trận cũ chỉ xóa khi server đã nhận. */
export function useStartRun() {
  const { act } = useGame();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useCallback(
    async (body: StartRunRequest) => {
      setBusy(true);
      setError(null);
      try {
        // Hồ sơ mới về cùng câu trả lời, nên màn trận luôn thấy đúng trận vừa tạo.
        await act<ActiveRun>("/runs", body);
        rememberRun(body);
        await clearRunLog();
        await navigate("/run");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [act, navigate],
  );
  return { start, busy, error };
}
