import { combatElement, ELITE_MOVES } from "@tt/shared";
import type { World } from "./world.ts";

const Act = { None: 0, Strike: 1, Aim: 2, Dash: 3 } as const;
const R = ELITE_MOVES.resist;

/**
 * Đòn chủ động của tinh anh (giáng đòn, lao tới) và cú lao của boss; kèm sức kháng khống chế. Chỉ có
 * trong tháp; chế độ khác mọi hàm ở đây trả về như không có gì.
 * Đòn nào cũng báo trước: chạy thì né được, đứng yên thì trúng. Không dùng RNG.
 */
export class EliteMoves {
  private readonly act: Uint8Array;
  /** Giây còn lại của bước đang làm. */
  private readonly left: Float32Array;
  private readonly wait: Float32Array;
  private readonly turn: Uint8Array;
  private readonly guard: Float32Array;
  private readonly angle: Float32Array;
  private readonly length: Float32Array;
  private readonly hit: Uint8Array;
  private bossWait = 0;

  constructor(
    private readonly w: World,
    capacity: number,
  ) {
    this.act = new Uint8Array(capacity);
    this.left = new Float32Array(capacity);
    this.wait = new Float32Array(capacity);
    this.turn = new Uint8Array(capacity);
    this.guard = new Float32Array(capacity);
    this.angle = new Float32Array(capacity);
    this.length = new Float32Array(capacity);
    this.hit = new Uint8Array(capacity);
  }

  /** Ô i vừa có yêu thú mới. */
  born(i: number): void {
    this.act[i] = Act.None;
    this.guard[i] = 0;
    // Lệch nhịp để nhiều con không ra đòn cùng lúc.
    this.wait[i] = ELITE_MOVES.firstSec + (i % 4) * 0.45;
    this.turn[i] = i % 2;
  }

  /** Đang ra đòn: không khống chế được. */
  acting(i: number): boolean {
    return this.act[i] !== Act.None;
  }

  /** Đang ngắm hoặc đang lao: không tự đi. Lúc giáng đòn thì vẫn áp tới. */
  charging(i: number): boolean {
    return this.act[i] === Act.Aim || this.act[i] === Act.Dash;
  }

  dashing(i: number): boolean {
    return this.act[i] === Act.Dash;
  }

  /** Giây choáng thật sự phải chịu; 0 là kháng hết. */
  stunTaken(i: number, sec: number): number {
    if (!this.w.floor || !this.w.isElite(i)) return sec;
    if (this.acting(i) || (this.guard[i] ?? 0) > 0) return 0;
    const taken = sec * R.stun;
    this.guard[i] = taken + R.stunGuardSec;
    return taken;
  }

  /** Phần tốc độ còn lại sau mọi nguồn chậm. */
  slowTaken(i: number, mult: number): number {
    if (!this.w.floor) return mult;
    if (this.w.isElite(i)) return Math.max(R.eliteSpeed, mult);
    return this.w.isBoss(i) ? Math.max(R.bossSpeed, mult) : mult;
  }

  /** Phần lực hút, đẩy lùi yêu thú i phải chịu; `elite` là phần của tinh anh ngoài tháp. */
  pullTaken(i: number, elite: number): number {
    if (this.acting(i) || this.w.isBoss(i)) return 0;
    if (!this.w.isElite(i)) return 1;
    return this.w.floor ? R.pull : elite;
  }

  /** Một bước của yêu thú i, gọi khi World di chuyển nó. */
  step(i: number, dt: number): void {
    const w = this.w;
    if (!w.floor) return;
    if ((this.guard[i] ?? 0) > 0) this.guard[i] = (this.guard[i] ?? 0) - dt;
    if (i === w.encounters.bossIndex && this.bossWait > 0) this.bossWait -= dt;
    if (this.acting(i)) {
      this.advance(i, dt);
      return;
    }
    // Phân thân và đối thủ so tài có lối đánh riêng.
    if (!w.isElite(i) || w.mminion[i] || i === w.fortunes.duelist) return;
    this.wait[i] = (this.wait[i] ?? 0) - dt;
    if ((this.wait[i] ?? 0) > 0 || (w.mstun[i] ?? 0) > 0) return;
    const d = Math.hypot(w.px - (w.mx[i] ?? 0), w.py - (w.my[i] ?? 0));
    if (d > ELITE_MOVES.range) return;
    this.wait[i] = ELITE_MOVES.everySec;
    this.turn[i] = 1 - (this.turn[i] ?? 0);
    if (this.turn[i]) this.aim(i, ELITE_MOVES.charge.warnSec, ELITE_MOVES.charge.over);
    else this.strike(i);
  }

  /** Boss lao tới khi người chơi đứng xa. Trả số giây boss bận, 0 là chưa lao. */
  bossCharge(i: number): number {
    const w = this.w;
    const c = ELITE_MOVES.bossCharge;
    const d = Math.hypot(w.px - (w.mx[i] ?? 0), w.py - (w.my[i] ?? 0));
    if (
      !w.floor ||
      this.bossWait > 0 ||
      d < c.far ||
      this.acting(i) ||
      !w.encounters.moves.bossFree
    )
      return 0;
    this.bossWait = c.everySec;
    this.aim(i, c.warnSec, 0);
    return c.warnSec + c.sec;
  }

  private strike(i: number): void {
    const w = this.w;
    const m = w.monsterTypes[w.mtype[i] ?? 0];
    if (!m) return;
    const s = ELITE_MOVES.strike;
    this.act[i] = Act.Strike;
    this.left[i] = s.warnSec;
    w.encounters.telegraph(
      w.px,
      w.py,
      s.radius,
      s.warnSec,
      m.damage * (w.mdmg[i] ?? 1) * s.damage,
      false,
      combatElement(m),
    );
  }

  private aim(i: number, sec: number, over: number): void {
    const w = this.w;
    const dx = w.px - (w.mx[i] ?? 0);
    const dy = w.py - (w.my[i] ?? 0);
    this.act[i] = Act.Aim;
    this.left[i] = sec;
    this.angle[i] = Math.atan2(dy, dx);
    this.length[i] = Math.hypot(dx, dy) + over;
    w.mflip[i] = dx < 0 ? 1 : 0;
  }

  private advance(i: number, dt: number): void {
    const w = this.w;
    const boss = w.isBoss(i);
    const dashSec = (boss ? ELITE_MOVES.bossCharge : ELITE_MOVES.charge).sec;
    if (this.act[i] === Act.Dash) {
      const v = (this.length[i] ?? 0) / dashSec;
      w.mx[i] = (w.mx[i] ?? 0) + Math.cos(this.angle[i] ?? 0) * v * dt;
      w.my[i] = (w.my[i] ?? 0) + Math.sin(this.angle[i] ?? 0) * v * dt;
      this.bite(i);
    }
    this.left[i] = (this.left[i] ?? 0) - dt;
    if ((this.left[i] ?? 0) > 0) return;
    if (this.act[i] === Act.Aim) {
      this.act[i] = Act.Dash;
      this.left[i] = dashSec;
      this.hit[i] = 0;
    } else this.act[i] = Act.None;
  }

  /** Cú lao chạm người: mỗi lần lao chỉ trúng một lần. */
  private bite(i: number): void {
    const w = this.w;
    if (this.hit[i]) return;
    const r = w.monsterRadius(i) + w.playerRadius;
    if (Math.hypot(w.px - (w.mx[i] ?? 0), w.py - (w.my[i] ?? 0)) > r) return;
    this.hit[i] = 1;
    const c = w.isBoss(i) ? ELITE_MOVES.bossCharge : ELITE_MOVES.charge;
    const m = w.monsterTypes[w.mtype[i] ?? 0];
    if (m) w.hurtPlayer(m.damage * (w.mdmg[i] ?? 1) * c.damage, true, w.elementOf(i));
  }

  /** Các đường lao đang báo trước, để vẽ và để bot né: gốc, hướng, chiều dài, nửa bề rộng, tiến độ 0..1. */
  eachLane(
    f: (x: number, y: number, angle: number, length: number, half: number, p: number) => void,
  ): void {
    const w = this.w;
    for (let i = 0; i < w.capacity; i++) {
      if (!w.malive[i] || this.act[i] !== Act.Aim) continue;
      const warn = (w.isBoss(i) ? ELITE_MOVES.bossCharge : ELITE_MOVES.charge).warnSec;
      const half = w.monsterRadius(i);
      f(
        w.mx[i] ?? 0,
        w.my[i] ?? 0,
        this.angle[i] ?? 0,
        (this.length[i] ?? 0) + half,
        half,
        1 - (this.left[i] ?? 0) / warn,
      );
    }
  }
}
