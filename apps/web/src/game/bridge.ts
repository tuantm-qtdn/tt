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
  paused: boolean;
}

export interface LevelUpCard {
  kind: "active" | "passive" | "fallback";
  id: string;
  name: string;
  desc: string;
  /** Cấp sau khi chọn; 1 là thần thông mới. */
  level: number;
  maxLevel: number;
  element: string | null;
}

export interface LevelUpView {
  cards: LevelUpCard[];
  rerollsLeft: number;
  banishesLeft: number;
}

export interface RunCommands {
  pause(): void;
  resume(): void;
  choose(index: number): void;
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
