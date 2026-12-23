import { GAME_DATA, type RunOutcome, type RunResult } from "@tt/shared";
import { api, ApiError } from "../api/client.ts";
import { clearRunLog, loadRunLog } from "../game/run-store.ts";
import { replay } from "../game/sim/replay.ts";

/**
 * Bỏ trận đang dở (mục 2.4): dựng lại trận từ nhật ký trên máy tới phút đã lưu, tính như rút
 * lui. Không có nhật ký (chơi ở máy khác) thì bỏ không thưởng.
 */
export async function abandonRun(runId: string): Promise<RunOutcome> {
  const log = await loadRunLog();
  let result: RunResult | undefined;
  if (log?.runId === runId && log.steps > 0) {
    const w = replay(log, GAME_DATA.runRules.fixedStep);
    w.retreat();
    result = w.toResult();
  }
  let outcome: RunOutcome;
  try {
    outcome = await api<RunOutcome>("POST", `/runs/${runId}/abandon`, result ? { result } : {});
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "RUN_RESULT_INVALID") throw e;
    outcome = await api<RunOutcome>("POST", `/runs/${runId}/abandon`, {});
  }
  await clearRunLog();
  return outcome;
}
