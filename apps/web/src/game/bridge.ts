import type {
  CombatElement,
  ElementId,
  RunResult,
  RunSkillState,
  SheetStat,
  SkillSlot,
} from "@tt/shared";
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
  /** Boss đang đánh là phân thân (Vô tận trước mốc boss của giới). */
  bossPhantom: boolean;
  /** Bậc tốc độ đang chọn (chỉ số TEMPOS) và có đang hiệu lực không: tới boss thì về x1. */
  tempo: number;
  tempoHeld: boolean;
  paused: boolean;
  /** Máu boss 0..1, null khi chưa có boss. */
  boss: number | null;
  bossPhase: number;
  /** Các hệ của boss, mỗi hệ một thanh máu, và thanh đang đánh. */
  bossElements: readonly CombatElement[];
  bossBar: number;
  /** Linh căn: các hệ, đã thức tỉnh tới đâu (0, 1, 2) và khiên Thổ so với máu tối đa. */
  root: { elements: readonly ElementId[]; stage: 0 | 1 | 2; shield: number } | null;
  /** Leo tháp: tầng tính từ chân tháp và trong trọng (1..10), Tháp ấn đã có, đang giữa hai tầng. */
  tower: {
    no: number;
    floor: number;
    zoneId: string;
    seals: number;
    left: number;
    resting: boolean;
    boss: "mid" | "elite" | null;
    /** Cửa đang đánh: tên, giây còn lại để kịp thưởng (null là không tính giờ). */
    door: { name: string; timeLeft: number | null } | null;
  } | null;
  /** Linh đàn đang thử thách: tên và tiến độ. */
  shrine: { label: string; progress: number; goal: number; timeLeft: number | null } | null;
  /** Đang so tài với tu sĩ gặp giữa trận: máu đối thủ 0..1 và giây còn lại. */
  duel: { hp: number; timeLeft: number } | null;
  /** Thần thông và bị động đang có, theo thứ tự nhận. */
  actives: RunSkillState["actives"];
  /** Ô của từng thần thông, cùng thứ tự với `actives`. */
  slots: readonly SkillSlot[];
  passives: RunSkillState["passives"];
  /** Phần hồi chiêu còn lại 0..1 của từng thần thông, cùng thứ tự với `actives`. */
  cooldowns: number[];
  /** Boss đang tụ một đòn có vùng báo trước. */
  warning: boolean;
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
  element: CombatElement | null;
  /** Vì sao gặp lựa chọn này: chiêu của tu sĩ, công pháp nào. */
  origin: string | null;
  /** Chiêu phụ kia: nhận thẻ này thì nó không hiện nữa trong trận. */
  closes: string | null;
  /** Mã thần thông hoặc bị động đang cầm mà lựa chọn này hợp kích được cùng. */
  fusesWith: string | null;
}

export interface LevelUpView {
  cards: LevelUpCard[];
  rerollsLeft: number;
  banishesLeft: number;
}

/** Kỳ ngộ, hoặc các cửa tháp, đang chờ người chơi chọn. */
export interface FortuneView {
  kind: "fortune" | "door";
  name: string;
  desc: string;
  options: { name: string; gain: string; cost: string | null; blocked: string | null }[];
}

export interface RunCommands {
  pause(): void;
  resume(): void;
  setTempo(index: number): void;
  choose(index: number): void;
  /** Chọn trong bảng kỳ ngộ hoặc bảng cửa tháp. */
  chooseFortune(index: number): void;
  retreat(): void;
  /** Kết quả trận để hiện màn tổng kết (chưa lưu ở giai đoạn 1). */
  result(): RunResult | null;
  /** Tác dụng hiện tại của một thần thông hoặc bị động đang có. */
  effectOf(id: string, level: number): SkillEffect;
  /** Sát thương mỗi nguồn đã gây từ đầu trận. */
  dealt(): Readonly<Record<string, number>>;
  /** Chỉ số trong trận sau mọi bị động, để đọc lúc tạm dừng. */
  stats(): Readonly<Partial<Record<SheetStat, number>>>;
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
    fortune(): void;
  };
}

type Listener = (s: HudSnapshot) => void;

export class RunBridge {
  private listeners = new Set<Listener>();
  private levelUpListeners = new Set<(v: LevelUpView | null) => void>();
  private fortuneListeners = new Set<(v: FortuneView | null) => void>();
  private noticeListeners = new Set<(text: string) => void>();
  commands: RunCommands | null = null;

  onLevelUp(fn: (v: LevelUpView | null) => void): () => void {
    this.levelUpListeners.add(fn);
    return () => this.levelUpListeners.delete(fn);
  }

  emitLevelUp(v: LevelUpView | null): void {
    for (const fn of this.levelUpListeners) fn(v);
  }

  onFortune(fn: (v: FortuneView | null) => void): () => void {
    this.fortuneListeners.add(fn);
    return () => this.fortuneListeners.delete(fn);
  }

  emitFortune(v: FortuneView | null): void {
    for (const fn of this.fortuneListeners) fn(v);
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
