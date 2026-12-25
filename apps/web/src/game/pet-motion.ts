import type { PetAction, PetKind } from "./pet-anim.ts";

/**
 * Cử động của linh sủng khi vẽ: chọn động tác, nhún, lấy đà, bật tới vồ rồi nhảy lùi. Chỉ đọc vị
 * trí và nhịp đánh từ mô phỏng, không ghi ngược lại, nên không đổi sát thương hay kết quả trận.
 */

/** Điều mô phỏng biết về một con trong khung hình này. */
export interface PetInput {
  readonly x: number;
  readonly y: number;
  /** Giây còn lại tới cú đánh kế tiếp; nhảy lên nghĩa là vừa đánh. */
  readonly cd: number;
  /** Mục tiêu đang đuổi, null khi đi theo tu sĩ. */
  readonly target: { readonly x: number; readonly y: number } | null;
}

/** Sắp đánh trong ngần này giây và đã áp sát thì khom người lấy đà. */
const WINDUP_SEC = 0.16;
const NEAR = 60;
const POUNCE_SEC = 0.34;
/** Đoạn đầu của cú vồ là lao tới, phần còn lại nhảy lùi. */
const POUNCE_OUT = 0.3;
const CAST_SEC = 0.5;
const LAND_SEC = 0.14;
/** Tốc độ hiển thị (pixel/giây) từ đây trở lên thì chạy. */
const RUN_SPEED = 26;
/** Dịch xa hơn ngần này trong một khung hình là được gọi về, không phải chạy. */
const TELEPORT = 90;

interface Feel {
  readonly dash: number;
  readonly hop: number;
  readonly fps: number;
  /** Độ cao bay thường trực. */
  readonly hover: number;
  /** Số vòng lăn trong một cú húc. */
  readonly spin: number;
}
const FEEL: Readonly<Record<PetKind, Feel>> = {
  beast: { dash: 24, hop: 12, fps: 15, hover: 0, spin: 0 },
  bird: { dash: 28, hop: -7, fps: 13, hover: 11, spin: 0 },
  snake: { dash: 20, hop: 4, fps: 12, hover: 0, spin: 0 },
  beetle: { dash: 22, hop: 6, fps: 16, hover: 0, spin: 1 },
};

const TAU = Math.PI * 2;
const bump = (k: number) => Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);

export class PetMotion {
  /** Vị trí chân trên đất, đã gồm cú lao. */
  x = 0;
  y = 0;
  /** Độ cao khỏi đất. */
  lift = 0;
  sx = 1;
  sy = 1;
  rot = 0;
  /** Quay mặt sang phải. */
  right = false;
  action: PetAction = "idle";
  frame = 0;
  /** Đang lao: vẽ kèm bóng mờ phía sau. */
  dashing = false;
  /** Đúng khung hình vừa vồ hoặc vừa chạm đất, để phát hiệu ứng. */
  struck = false;
  landed = false;
  warped = false;
  /** Hướng cú vồ, radian. */
  aim = 0;

  private started = false;
  private px = 0;
  private py = 0;
  private cd = 0;
  private speed = 0;
  private clock: number;
  private pounce = 0;
  private cast = 0;
  private land = 0;
  private wait: number;
  private play = 0;
  private lean = 0;

  constructor(
    private readonly kind: PetKind,
    /** Để hai con không cử động đều nhau. */
    private readonly phase: number,
  ) {
    this.clock = phase;
    this.wait = 2 + phase;
  }

  /** Vừa dùng tài: bật lên một nhịp. */
  useTalent(): void {
    this.cast = CAST_SEC;
  }

  update(dt: number, p: PetInput): void {
    const feel = FEEL[this.kind];
    this.struck = false;
    this.landed = false;
    this.warped = false;
    if (!this.started) {
      this.started = true;
      [this.px, this.py, this.cd] = [p.x, p.y, p.cd];
    }
    const dx = p.x - this.px;
    const dy = p.y - this.py;
    const moved = Math.hypot(dx, dy);
    [this.px, this.py] = [p.x, p.y];
    if (moved > TELEPORT) {
      this.warped = true;
      this.speed = 0;
    } else if (dt > 0) {
      this.speed += (moved / dt - this.speed) * Math.min(1, dt * 14);
    }

    if (p.cd > this.cd + 0.05) {
      this.struck = true;
      this.pounce = POUNCE_SEC;
    } else if (p.target && this.pounce <= 0) {
      this.aim = Math.atan2(p.target.y - p.y, p.target.x - p.x);
    }
    this.cd = p.cd;

    const wasUp = this.pounce > 0;
    // Khung hình vừa vồ giữ nguyên đầu động tác để không mất nhịp lao tới.
    if (!this.struck) this.pounce = Math.max(0, this.pounce - dt);
    if (wasUp && this.pounce <= 0) {
      this.landed = true;
      this.land = LAND_SEC;
    }
    this.cast = Math.max(0, this.cast - dt);
    this.land = Math.max(0, this.land - dt);
    this.clock += dt;

    const near =
      p.target !== null && Math.hypot(p.target.x - p.x, p.target.y - p.y) < NEAR + feel.dash;
    const running = this.speed > RUN_SPEED;

    let ox = 0;
    let oy = 0;
    this.lift = feel.hover + (feel.hover > 0 ? Math.sin(this.clock * 4) * 2.5 : 0);
    this.sx = 1;
    this.sy = 1;
    this.rot = 0;
    this.dashing = false;

    if (this.pounce > 0) {
      const k = 1 - this.pounce / POUNCE_SEC;
      const out = k < POUNCE_OUT;
      const reach = out
        ? 0.45 + 0.55 * Math.sin((k / POUNCE_OUT) * (Math.PI / 2))
        : ((1 - k) / (1 - POUNCE_OUT)) ** 1.5;
      ox = Math.cos(this.aim) * feel.dash * reach;
      oy = Math.sin(this.aim) * feel.dash * reach;
      this.lift = Math.max(0, this.lift + bump(k) * feel.hop);
      this.right = Math.cos(this.aim) > 0;
      const side = this.right ? 1 : -1;
      if (feel.spin > 0) this.rot = side * TAU * feel.spin * k;
      else this.rot = side * (out ? 0.22 : -0.12 * (1 - k));
      this.sx = out ? 1.22 : 1;
      this.sy = out ? 0.84 : 1.04;
      this.dashing = out || k < 0.5;
      this.action = "strike";
      this.frame = out ? 0 : 1;
    } else if (this.cast > 0) {
      const k = 1 - this.cast / CAST_SEC;
      this.lift += bump(k) * 16;
      this.sx = 1 - 0.1 * bump(k);
      this.sy = 1 + 0.14 * bump(k);
      this.action = k < 0.2 ? "windup" : "strike";
      this.frame = k < 0.7 ? 0 : 1;
    } else if (near && p.cd > 0 && p.cd < WINDUP_SEC) {
      // Thu mình lùi lại trước khi bật.
      const k = 1 - p.cd / WINDUP_SEC;
      ox = -Math.cos(this.aim) * 6 * k;
      oy = -Math.sin(this.aim) * 6 * k;
      this.right = Math.cos(this.aim) > 0;
      this.sx = 1 + 0.12 * k;
      this.sy = 1 - 0.16 * k;
      this.action = "windup";
      this.frame = 0;
    } else if (running || near) {
      // Áp sát mà chưa tới nhịp đánh thì lượn qua lại rình mồi.
      if (near && !running) {
        const s = Math.sin(this.clock * 7) * 7;
        ox = -Math.sin(this.aim) * s;
        oy = Math.cos(this.aim) * s;
        this.right = Math.cos(this.aim) > 0;
      } else if (Math.abs(dx) > 0.3 && !this.warped) this.right = dx > 0;
      const step = this.clock * feel.fps;
      this.action = "run";
      this.frame = Math.floor(step) % 6;
      if (this.kind === "beast" || this.kind === "beetle") {
        const s = Math.sin((step / 6) * TAU);
        const big = this.kind === "beast" ? 1 : 0.35;
        this.lift += Math.max(0, s) * 5 * big;
        this.sx = 1 + 0.06 * s * big;
        this.sy = 1 - 0.06 * s * big;
      }
    } else {
      this.action = "idle";
      this.frame = Math.floor(this.clock * 5) % 4;
      const breath = Math.sin(this.clock * 3.2);
      this.sx = 1 - breath * 0.015;
      this.sy = 1 + breath * 0.03;
      // Đứng lâu thì chốc chốc nhảy cẫng hoặc ngoái nhìn.
      this.wait -= dt;
      if (this.wait <= 0) {
        this.play = 0.42;
        this.wait = 2.4 + ((this.clock * 1.7 + this.phase) % 2);
        this.right = !this.right;
      }
      if (this.play > 0) {
        this.play -= dt;
        const k = bump(1 - this.play / 0.42);
        this.lift += k * 8;
        this.sy += k * 0.08;
      }
    }

    if (this.land > 0 && this.pounce <= 0) {
      const k = this.land / LAND_SEC;
      this.sx *= 1 + 0.16 * k;
      this.sy *= 1 - 0.2 * k;
    }
    // Chạy thì chúi về phía trước, đổi hướng thì nghiêng dần chứ không giật.
    const want = this.action === "run" && running && moved > 0 ? (dx / moved) * 0.13 : 0;
    this.lean += (want - this.lean) * Math.min(1, dt * 10);
    if (this.pounce <= 0) this.rot += this.lean;

    this.x = p.x + ox;
    this.y = p.y + oy;
  }
}
