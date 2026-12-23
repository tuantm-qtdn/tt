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

export interface RunCommands {
  pause(): void;
  resume(): void;
  /** Chỉ để thử nghiệm. */
  dev: {
    fill(n: number): void;
    killAround(r: number): void;
    setGodMode(on: boolean): void;
    setSpeed(stepsPerFrame: number): void;
  };
}

type Listener = (s: HudSnapshot) => void;

export class RunBridge {
  private listeners = new Set<Listener>();
  commands: RunCommands | null = null;

  onHud(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emitHud(s: HudSnapshot): void {
    for (const fn of this.listeners) fn(s);
  }
}
