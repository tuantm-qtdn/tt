import { LOG_VERSION } from "./log-version.ts";
import type { RunStart } from "./world.ts";
import { World } from "./world.ts";

/**
 * Nhật ký một trận: mô phỏng tất định theo seed và bước cố định, nên chỉ cần lưu hướng đi và
 * các lựa chọn là dựng lại đúng trận ở bất kỳ bước nào. Lưu vào IndexedDB để tắt app giữa
 * trận rồi mở lại vẫn chơi tiếp đúng phút (mục 2.8).
 */
export interface RunLog {
  readonly v: typeof LOG_VERSION;
  readonly runId: string;
  readonly start: RunStart;
  /** Số bước đã chạy lúc lưu. */
  steps: number;
  /** Bộ ba phẳng [bước, x, y]: từ bước đó đi theo hướng (x, y). */
  readonly moves: number[];
  /** Bộ ba phẳng [bước, mã lệnh, tham số], chạy trước bước đó. */
  readonly cmds: number[];
}

export const Cmd = {
  Choose: 1,
  Reroll: 2,
  Banish: 3,
  Retreat: 4,
  Tempo: 5,
  Fortune: 6,
  Door: 7,
} as const;
export type CmdCode = (typeof Cmd)[keyof typeof Cmd];

/** Làm tròn hướng đi để nhật ký gọn và trận chạy lại ra đúng số. */
export const quantize = (v: number): number => Math.round(v * 32) / 32;

export function newLog(runId: string, start: RunStart): RunLog {
  return { v: LOG_VERSION, runId, start, steps: 0, moves: [], cmds: [] };
}

/** Ghi nhật ký trong lúc chơi. Gọi `move` trước mỗi bước, `cmd` khi người chơi chọn. */
export class Recorder {
  private lastX = 0;
  private lastY = 0;

  constructor(readonly log: RunLog) {
    const m = log.moves;
    if (m.length >= 3) {
      this.lastX = m[m.length - 2] ?? 0;
      this.lastY = m[m.length - 1] ?? 0;
    }
  }

  move(step: number, x: number, y: number): void {
    if (x === this.lastX && y === this.lastY) return;
    this.lastX = x;
    this.lastY = y;
    this.log.moves.push(step, x, y);
  }

  cmd(step: number, code: CmdCode, arg = 0): void {
    this.log.cmds.push(step, code, arg);
  }
}

function apply(w: World, code: number, arg: number): void {
  if (code === Cmd.Choose) w.chooseLevelUp(arg);
  else if (code === Cmd.Reroll) w.rerollLevelUp();
  else if (code === Cmd.Banish) w.banishLevelUp(arg);
  else if (code === Cmd.Retreat) w.retreat();
  else if (code === Cmd.Tempo) w.setTempo(arg);
  else if (code === Cmd.Fortune) w.fortunes.choose(arg);
  else if (code === Cmd.Door) w.chooseDoor(arg);
}

/**
 * Dựng lại trận từ nhật ký tới `log.steps`, theo đúng thứ tự màn trận làm: trước mỗi bước mở
 * bảng lên cấp nếu còn lượt, chạy các lệnh của bước đó, rồi mới bước.
 */
export function replay(log: RunLog, dt: number): World {
  const w = new World(log.start);
  const { moves, cmds } = log;
  let mi = 0;
  let ci = 0;
  let x = 0;
  let y = 0;
  const runCmds = (s: number) => {
    if (!w.ended) w.openLevelUp();
    while (ci < cmds.length && cmds[ci] === s) {
      apply(w, cmds[ci + 1] ?? 0, cmds[ci + 2] ?? 0);
      ci += 3;
      if (!w.ended) w.openLevelUp();
    }
  };
  for (let s = 0; s < log.steps && !w.ended; s++) {
    runCmds(s);
    while (mi < moves.length && moves[mi] === s) {
      x = moves[mi + 1] ?? 0;
      y = moves[mi + 2] ?? 0;
      mi += 3;
    }
    w.step(dt, x, y);
  }
  runCmds(log.steps);
  return w;
}
