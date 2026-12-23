import type { ZoneMechanic } from "@tt/shared";
import type { Rng } from "@tt/shared";
import type { World } from "./world.ts";

export const POOL_CAPACITY = 8;
export const RIFT_CAPACITY = 6;
const TAU = Math.PI * 2;
/** Sau khi bị khe không gian kéo đi, miễn kéo tiếp ngần này giây. */
const RIFT_COOLDOWN = 1.2;

/**
 * Cơ chế riêng của từng giới (mục 1.8, T28). Chạy chung bước cố định với World,
 * dùng RNG nhánh "hazard" nên giới không có cơ chế không đổi dãy số của trận.
 * Sát thương ghi trong dữ liệu là phần sinh lực tối đa của người chơi.
 */
export class Hazards {
  readonly mech: ZoneMechanic | undefined;
  // Vũng độc
  readonly poolX = new Float32Array(POOL_CAPACITY);
  readonly poolY = new Float32Array(POOL_CAPACITY);
  readonly poolLife = new Float32Array(POOL_CAPACITY);
  /** Giây đã đứng liên tục trong vũng. */
  standSec = 0;
  // Khe không gian
  readonly riftX = new Float32Array(RIFT_CAPACITY);
  readonly riftY = new Float32Array(RIFT_CAPACITY);
  readonly riftLife = new Float32Array(RIFT_CAPACITY);
  private riftCd = 0;
  // Thủy triều
  tideRadius = 0;
  // Băng trơn
  vx = 0;
  vy = 0;
  // Dung nham, sét, lôi kiếp
  private timer = 0;
  private wave = 0;
  private strikesLeft = 0;
  private strikeTimer = 0;
  private readonly fxLightning: number;
  private readonly fxRevive: number;

  constructor(
    private readonly w: World,
    private readonly rng: Rng,
  ) {
    this.mech = w.zone.mechanic;
    this.fxLightning = w.fxIndex("lightning-strike");
    this.fxRevive = w.fxIndex("hon-day");
    const m = this.mech;
    if (m?.kind === "tide") this.tideRadius = m.maxRadius;
    if (m?.kind === "lava" || m?.kind === "lightning") this.timer = m.everySec;
    if (m?.kind === "tribulation") this.timer = m.everySec;
  }

  /**
   * Đòn của giới tính theo phần sinh lực nên không yếu đi khi người chơi mạnh lên. Vì vậy ở độ khó
   * cao chỉ nhân căn bậc hai của hệ số sát thương (hurtPlayer nhân phần còn lại).
   */
  private damage(fraction: number): number {
    return (this.w.maxHp * fraction) / Math.sqrt(this.w.rules.damageMult);
  }

  get poolCount(): number {
    return this.mech?.kind === "poisonPools" ? Math.min(POOL_CAPACITY, this.mech.count) : 0;
  }

  get riftCount(): number {
    return this.mech?.kind === "rifts" ? Math.min(RIFT_CAPACITY, this.mech.count) : 0;
  }

  /** Tốc độ thật trên mặt băng: đuổi dần theo tốc độ mong muốn. */
  velocity(wantX: number, wantY: number, dt: number): void {
    const m = this.mech;
    if (m?.kind !== "ice") {
      this.vx = wantX;
      this.vy = wantY;
      return;
    }
    const k = Math.min(1, m.accel * dt);
    this.vx += (wantX - this.vx) * k;
    this.vy += (wantY - this.vy) * k;
  }

  update(dt: number): void {
    const m = this.mech;
    if (!m) return;
    const w = this.w;
    switch (m.kind) {
      case "poisonPools": {
        let inside = false;
        for (let k = 0; k < this.poolCount; k++) {
          const life = (this.poolLife[k] ?? 0) - dt;
          this.poolLife[k] = life;
          if (life <= 0)
            this.placeAround(this.poolX, this.poolY, this.poolLife, k, m.lifeSec, 90, 320);
          const dx = w.px - (this.poolX[k] ?? 0);
          const dy = w.py - (this.poolY[k] ?? 0);
          if (dx * dx + dy * dy < m.radius * m.radius) inside = true;
        }
        this.standSec = inside ? this.standSec + dt : 0;
        if (this.standSec > m.graceSec) w.drainHp(w.maxHp * m.dps * dt);
        break;
      }
      case "lava":
      case "lightning": {
        this.timer -= dt;
        if (this.timer > 0) break;
        this.timer += m.everySec;
        const lightning = m.kind === "lightning";
        for (let n = 0; n < m.count; n++) {
          // Đòn đầu nhắm ngay chỗ đứng để người chơi phải di chuyển.
          const a = this.rng.float(0, TAU);
          const d = n === 0 ? 0 : this.rng.float(60, 220);
          w.encounters.telegraph(
            w.px + Math.cos(a) * d,
            w.py + Math.sin(a) * d,
            m.radius,
            m.delay,
            this.damage(m.damage),
            false,
            lightning ? m.monsterHpFraction : 0,
            lightning ? this.fxLightning : -1,
          );
        }
        break;
      }
      case "tide": {
        const phase = (w.t % m.periodSec) / m.periodSec;
        this.tideRadius =
          m.minRadius + (m.maxRadius - m.minRadius) * (0.5 + 0.5 * Math.cos(phase * TAU));
        if (Math.hypot(w.px, w.py) > this.tideRadius) w.drainHp(w.maxHp * m.dps * dt);
        break;
      }
      case "rifts": {
        if (this.riftCd > 0) this.riftCd -= dt;
        for (let k = 0; k < this.riftCount; k++) {
          const life = (this.riftLife[k] ?? 0) - dt;
          this.riftLife[k] = life;
          if (life <= 0) {
            this.placeAround(this.riftX, this.riftY, this.riftLife, k, m.lifeSec, 120, 340);
            continue;
          }
          if (this.riftCd > 0) continue;
          const dx = w.px - (this.riftX[k] ?? 0);
          const dy = w.py - (this.riftY[k] ?? 0);
          const r = m.radius + w.playerRadius;
          if (dx * dx + dy * dy < r * r) {
            const a = this.rng.float(0, TAU);
            w.teleport(w.px + Math.cos(a) * m.jump, w.py + Math.sin(a) * m.jump);
            this.riftCd = RIFT_COOLDOWN;
            this.riftLife[k] = 0;
            w.notice = "Khe không gian kéo đi!";
          }
        }
        break;
      }
      case "tribulation": {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.timer += m.everySec;
          this.strikesLeft = m.strikes;
          this.strikeTimer = 0;
          this.wave++;
          w.notice = `Lôi kiếp đợt ${this.wave}!`;
        }
        if (this.strikesLeft > 0) {
          this.strikeTimer -= dt;
          if (this.strikeTimer <= 0) {
            this.strikeTimer += m.gapSec;
            this.strikesLeft--;
            w.encounters.telegraph(
              w.px,
              w.py,
              m.radius,
              m.delay,
              this.damage(m.damage * (1 + m.growth * (this.wave - 1))),
              false,
              0.3,
              this.fxLightning,
            );
          }
        }
        break;
      }
      case "ice":
      case "reviveOnce":
        break;
    }
  }

  /** Tàn binh hồi sinh một lần (Cổ Chiến Trường). Gọi sau khi ô của yêu thú đã được giải phóng. */
  maybeRevive(monsterIndex: number, x: number, y: number): void {
    const m = this.mech;
    if (m?.kind !== "reviveOnce") return;
    if (!this.rng.chance(m.chance)) return;
    const type = this.w.monsterTypes[monsterIndex];
    if (!type) return;
    const i = this.w.addMonster(type, x, y, m.hpFraction);
    // Lần sống lại không tính diệt, không rơi linh khí, không sống lại nữa.
    if (i >= 0) this.w.mminion[i] = 1;
    this.w.fx.push(this.fxRevive, x, y, type.radius * 2);
  }

  private placeAround(
    xs: Float32Array,
    ys: Float32Array,
    lives: Float32Array,
    k: number,
    life: number,
    min: number,
    max: number,
  ): void {
    const a = this.rng.float(0, TAU);
    const d = this.rng.float(min, max);
    xs[k] = this.w.px + Math.cos(a) * d;
    ys[k] = this.w.py + Math.sin(a) * d;
    // Lệch tuổi để các vũng không cùng dời một lúc.
    lives[k] = life * this.rng.float(0.6, 1);
  }
}
