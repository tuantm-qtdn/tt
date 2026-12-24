import type { RunResult, RunSkillState } from "@tt/shared";
import type { SkillEffect } from "./skill-info.ts";

/** Kênh giữa Phaser và React (mục 2.8): React chỉ đọc ảnh chụp HUD và gửi lệnh, không đụng mô phỏng. */
export interface HudSnapshot {
  t: number;
  duration: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpNext: number;
  kills: number;
  alive: number;
  gems: number;
  fps: number;
  dead: boolean;
  timeUp: boolean;
  /** Bậc tốc độ đang chọn (chỉ số TEMPOS) và có đang hiệu lực không: tới boss thì về x1. */
  tempo: number;
  tempoHeld: boolean;
  paused: boolean;
  /** Máu boss 0..1, null khi chưa có boss. */
  boss: number | null;
  bossPhase: number;
  /** Leo tháp: tầng trong trọng (1..10), yêu thú còn lại, đang nghỉ giữa hai tầng. */
  tower: { floor: number; left: number; resting: boolean; boss: "mid" | "elite" | null } | null;
  /** Linh đàn đang thử thách: tên và tiến độ. */
  shrine: { label: string; progress: number; goal: number; timeLeft: number | null } | null;
  /** Thần thông và bị động đang có, theo thứ tự nhận. */
  actives: RunSkillState["actives"];
  passives: RunSkillState["passives"];
  status: "victory" | "dead" | "retreat" | null;
}

export interface LevelUpCard {
  kind: "active" | "passive" | "fallback";
  id: string;
  name: string;
  desc: string;
  /** Trị số sẽ nhận hoặc sẽ thay đổi khi chọn; null với lựa chọn dự phòng. */
  effect: SkillEffect | null;
  /** Cấp sau khi chọn; 1 là thần thông mới. */
  level: number;
  maxLevel: number;
  element: string | null;
  /** Vì sao gặp lựa chọn này: chiêu của tu sĩ, công pháp nào. */
  origin: string | null;
  /** Mã thần thông hoặc bị động đang cầm mà lựa chọn này hợp kích được cùng. */
  fusesWith: string | null;
}

export interface LevelUpView {
  cards: LevelUpCard[];
  rerollsLeft: number;
  banishesLeft: number;
}

export interface RunCommands {
  pause(): void;
  resume(): void;
  setTempo(index: number): void;
  choose(index: number): void;
  retreat(): void;
  /** Kết quả trận để hiện màn tổng kết (chưa lưu ở giai đoạn 1). */
  result(): RunResult | null;
  /** Tác dụng hiện tại của một thần thông hoặc bị động đang có. */
  effectOf(id: string, level: number): SkillEffect;
  reroll(): void;
  banish(index: number): void;
  /** Chỉ để thử nghiệm. */
  dev: {
    fill(n: number): void;
    killAround(r: number): void;
    setGodMode(on: boolean): void;
    setSpeed(stepsPerFrame: number): void;
    levelUp(times: number): void;
    chest(): void;
  };
}

type Listener = (s: HudSnapshot) => void;

export class RunBridge {
  private listeners = new Set<Listener>();
  private levelUpListeners = new Set<(v: LevelUpView | null) => void>();
  private noticeListeners = new Set<(text: string) => void>();
  commands: RunCommands | null = null;

  onLevelUp(fn: (v: LevelUpView | null) => void): () => void {
    this.levelUpListeners.add(fn);
    return () => this.levelUpListeners.delete(fn);
  }

  emitLevelUp(v: LevelUpView | null): void {
    for (const fn of this.levelUpListeners) fn(v);
  }

  /** Thông báo ngắn giữa màn (dung hợp, rương). */
  onNotice(fn: (text: string) => void): () => void {
    this.noticeListeners.add(fn);
    return () => this.noticeListeners.delete(fn);
  }

  emitNotice(text: string): void {
    for (const fn of this.noticeListeners) fn(text);
  }

  onHud(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitHud(s: HudSnapshot): void {
    for (const fn of this.listeners) fn(s);
  }
}
