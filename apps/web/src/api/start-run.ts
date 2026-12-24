import type { ActiveRun, StartRunRequest } from "@tt/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { rememberRun } from "../app/last-run.ts";
import { clearRunLog } from "../game/run-store.ts";
import { api } from "./client.ts";
import { useGame } from "./game.tsx";

/** Bắt đầu trận (POST /runs), nhớ lại lựa chọn rồi vào màn chơi. */
export function useStartRun() {
  const { refresh } = useGame();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = (body: StartRunRequest) => {
    setBusy(true);
    setError(null);
    api<ActiveRun>("POST", "/runs", body)
      .then(async () => {
        rememberRun(body);
        await clearRunLog();
        await refresh();
        await navigate("/run");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setBusy(false));
  };
  return { start, busy, error, setError };
}
