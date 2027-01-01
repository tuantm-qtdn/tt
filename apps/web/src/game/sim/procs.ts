import type { ProcAct, ResolvedProc } from "@tt/shared";
import type { World } from "./world.ts";

/** Dịch chuyển xong thì miễn đòn chừng này giây, đủ để đứng vững ở chỗ mới. */
const DASH_INVULN = 0.6;
const TAU = Math.PI * 2;
/** Một công pháp đổi tốc độ hoặc sát thương trong lúc còn hiệu lực. */
interface Boost {
  pct: number;
  left: number;
}

/** Vùng do công pháp để lại trên đất (`pool`). */
interface Pool {
  readonly proc: ResolvedProc;
  readonly act: Extract<ProcAct, { do: "pool" }>;
  readonly fx: number;
  readonly x: number;
  readonly y: number;
  left: number;
  /** Giây tới lần gây sát thương kế. */
  tick: number;
  /** Giây tới lần vẽ lại hiệu ứng. */
  redraw: number;
}
const POOL_TICK = 0.5;
const POOL_REDRAW = 1.5;
/** Khoảng cách giữa hai hiệu ứng dọc đường lao. */
const RUSH_GAP = 60;

/**
 * Công pháp tự kích hoạt (Tâm pháp, Thân pháp, Hộ thể, Bí thuật có `proc`). Điều kiện chỉ được ghi
 * nhận lúc xảy ra, việc đánh yêu thú dồn vào `update` để không chen giữa lúc đòn khác đang duyệt
 * danh sách. Không lắp quyển nào thì trận chạy y như không có lớp này.
 */
export class Procs {
  private readonly list: readonly ResolvedProc[];
  /** Giây hồi (every, hurt, low), giây đã đi (move) hoặc mốc diệt kế (kills). */
  private readonly timer: Float64Array;
  private readonly armed: Uint8Array;
  private readonly hits: Int32Array;
  private readonly haste: Boost = { pct: 0, left: 0 };
  private readonly rage: Boost = { pct: 0, left: 0 };
  private readonly pools: Pool[] = [];
  /** Số lần từng công pháp đã phát, để màn trận hiện pháp tướng đúng lúc. */
  readonly fired: Uint32Array;
  private shield = 0;
  private shieldLeft = 0;
  private dirX = 0;
  private dirY = 0;

  constructor(
    private readonly w: World,
    list: readonly ResolvedProc[],
  ) {
    this.list = list;
    this.timer = new Float64Array(list.length);
    this.fired = new Uint32Array(list.length);
    this.armed = new Uint8Array(list.length);
    this.hits = new Int32Array(list.length > 0 ? w.capacity : 0);
    list.forEach((p, k) => {
      if (p.when.on === "every") this.timer[k] = p.when.sec;
      if (p.when.on === "kills") this.timer[k] = p.when.count;
    });
  }

  /** % sát thương đang được cộng; World đọc khi tính lại chỉ số. */
  get might(): number {
    return this.rage.left > 0 ? this.rage.pct : 0;
  }

  /** Nhân tốc độ di chuyển của tu sĩ. */
  get speed(): number {
    return this.haste.left > 0 ? 1 + this.haste.pct / 100 : 1;
  }

  /** Phần khiên còn lại so với sinh lực tối đa, để vẽ. */
  get shieldRatio(): number {
    return this.shieldLeft > 0 ? this.shield / this.w.maxHp : 0;
  }

  onLevelUp(): void {
    this.arm("levelUp");
  }

  /** Vừa mất máu vì một đòn. */
  onHurt(): void {
    this.arm("hurt");
  }

  private arm(on: "levelUp" | "hurt"): void {
    for (let k = 0; k < this.list.length; k++)
      if (this.list[k]?.when.on === on && (this.timer[k] ?? 0) <= 0) this.armed[k] = 1;
  }

  /** Khiên đỡ trước, trả phần sát thương còn lại. */
  absorb(damage: number): number {
    if (this.shieldLeft <= 0) return damage;
    const taken = Math.min(this.shield, damage);
    this.shield -= taken;
    if (this.shield <= 0) this.shieldLeft = 0;
    return damage - taken;
  }

  /** Chạy một lần mỗi bước. (ix, iy) là hướng người chơi đang đi. */
  update(dt: number, ix: number, iy: number): void {
    if (this.list.length === 0) return;
    const w = this.w;
    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      this.dirX = ix;
      this.dirY = iy;
    }
    this.haste.left -= dt;
    this.shieldLeft -= dt;
    if (this.rage.left > 0 && (this.rage.left -= dt) <= 0) w.refreshStats();

    for (let k = 0; k < this.list.length; k++) {
      const p = this.list[k];
      if (!p) continue;
      const when = p.when;
      let go = this.armed[k] === 1;
      this.armed[k] = 0;
      if (when.on === "kills") {
        if (w.kills >= (this.timer[k] ?? 0)) {
          this.timer[k] = w.kills + when.count;
          go = true;
        }
      } else if (when.on === "move") {
        const run = moving ? (this.timer[k] ?? 0) + dt : 0;
        go = run >= when.sec;
        this.timer[k] = go ? 0 : run;
      } else if (when.on !== "levelUp") {
        this.timer[k] = Math.max(0, (this.timer[k] ?? 0) - dt);
        if (when.on === "every") go = this.timer[k] === 0;
        if (when.on === "low") go = this.timer[k] === 0 && w.hp < w.maxHp * when.below;
        if (go) this.timer[k] = when.sec;
      }
      if (go) {
        this.fired[k] = (this.fired[k] ?? 0) + 1;
        this.run(p);
      }
    }
    for (let k = this.pools.length - 1; k >= 0; k--) {
      const pool = this.pools[k];
      if (pool && !this.runPool(pool, dt)) this.pools.splice(k, 1);
    }
  }

  private run(p: ResolvedProc): void {
    const w = this.w;
    const fx = w.fxIndex(p.fx);
    // Quanh người thì hiệu ứng đi theo tu sĩ; các đòn trong PLACED tự đặt hiệu ứng ở chỗ của mình.
    if (!p.acts.some((a) => PLACED.has(a.do))) {
      const size = Math.max(44, ...p.acts.map((a) => (a.do === "blast" ? a.radius : 0)));
      w.selfFx.push(fx, w.px, w.py, size);
    }
    for (const a of p.acts) this.act(p, a, fx);
  }

  private act(p: ResolvedProc, a: ProcAct, fx: number): void {
    const w = this.w;
    switch (a.do) {
      case "heal":
        w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * a.pct) / 100);
        break;
      case "shield":
        this.shield = Math.max(this.shieldLeft > 0 ? this.shield : 0, (w.maxHp * a.pct) / 100);
        this.shieldLeft = a.sec;
        break;
      case "haste":
        this.haste.pct = a.pct;
        this.haste.left = a.sec;
        break;
      case "might":
        this.rage.pct = a.pct;
        this.rage.left = a.sec;
        w.refreshStats();
        break;
      case "magnet":
        w.magnetizeNear();
        break;
      case "dash": {
        // Chưa đi bước nào thì lướt theo một hướng bất kỳ.
        const still = this.dirX === 0 && this.dirY === 0;
        const angle = still ? w.rngProc.float(0, TAU) : Math.atan2(this.dirY, this.dirX);
        w.fx.push(fx, w.px, w.py, 40);
        w.slideTo(w.px + Math.cos(angle) * a.distance, w.py + Math.sin(angle) * a.distance);
        w.invuln = Math.max(w.invuln, DASH_INVULN);
        w.selfFx.push(p.fxEnd ? w.fxIndex(p.fxEnd) : fx, w.px, w.py, 40);
        break;
      }
      case "blast":
        this.hitCircle(p, w.px, w.py, a.radius, a.damage, a.slowPct, a.stunSec);
        break;
      case "strike":
        for (let n = 0; n < a.count; n++) {
          const i = w.randomVisible(w.rngProc);
          if (i < 0) break;
          const x = w.mx[i] ?? 0;
          const y = w.my[i] ?? 0;
          w.fx.push(fx, x, y, a.radius);
          this.hitCircle(p, x, y, a.radius, a.damage, a.slowPct, 0);
        }
        break;
      case "rush":
        for (let n = 0; n < a.count; n++) {
          const i = w.randomVisible(w.rngProc);
          if (i < 0) break;
          const angle = Math.atan2((w.my[i] ?? 0) - w.py, (w.mx[i] ?? 0) - w.px);
          const dx = Math.cos(angle);
          const dy = Math.sin(angle);
          for (let d = RUSH_GAP / 2; d < a.length; d += RUSH_GAP)
            w.fx.push(fx, w.px + dx * d, w.py + dy * d, a.radius);
          this.hitLane(p, dx, dy, a.length, a.radius, a.damage);
        }
        break;
      case "pool": {
        const i = w.randomVisible(w.rngProc);
        if (i < 0) break;
        this.pools.push({
          proc: p,
          act: a,
          fx,
          x: w.mx[i] ?? 0,
          y: w.my[i] ?? 0,
          left: a.sec,
          tick: 0,
          redraw: 0,
        });
        break;
      }
      case "shove":
        this.move(w.px, w.py, a.radius, a.distance);
        break;
    }
  }

  /** Trả false khi vùng đã tan. */
  private runPool(pool: Pool, dt: number): boolean {
    const { act: a, x, y } = pool;
    pool.left -= dt;
    if (pool.left <= 0) return false;
    pool.redraw -= dt;
    if (pool.redraw <= 0) {
      pool.redraw = POOL_REDRAW;
      this.w.fx.push(pool.fx, x, y, a.radius);
    }
    if (a.pull > 0) this.move(x, y, a.radius, -a.pull * dt);
    pool.tick -= dt;
    if (pool.tick <= 0) {
      pool.tick += POOL_TICK;
      this.hitCircle(pool.proc, x, y, a.radius, a.damage, a.slowPct, 0);
    }
    return true;
  }

  /** Dời yêu thú trong vòng ra xa tâm `by` pixel; âm là kéo vào, không quá tâm. Boss đứng yên. */
  private move(x: number, y: number, r: number, by: number): void {
    const w = this.w;
    const n = w.queryMonsters(x, y, r, this.hits);
    for (let k = 0; k < n; k++) {
      const i = this.hits[k] ?? -1;
      if (i < 0 || !w.malive[i] || w.isBoss(i)) continue;
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      const d = Math.hypot(dx, dy);
      if (d < 1 || d > r) continue;
      const to = Math.max(0, d + by * w.eliteMoves.pullTaken(i, 1)) / d;
      w.mx[i] = x + dx * to;
      w.my[i] = y + dy * to;
    }
  }

  /** Đánh mọi yêu thú trên đường thẳng từ chân tu sĩ theo hướng (dx, dy). */
  private hitLane(
    p: ResolvedProc,
    dx: number,
    dy: number,
    length: number,
    r: number,
    damage: number,
  ): void {
    const w = this.w;
    const half = length / 2;
    const n = w.queryMonsters(
      w.px + dx * half,
      w.py + dy * half,
      half + r + w.maxMonsterRadius,
      this.hits,
    );
    for (let k = 0; k < n; k++) {
      const i = this.hits[k] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const mx = (w.mx[i] ?? 0) - w.px;
      const my = (w.my[i] ?? 0) - w.py;
      const along = Math.min(length, Math.max(0, mx * dx + my * dy));
      if (Math.hypot(mx - dx * along, my - dy * along) > r + w.monsterRadius(i)) continue;
      w.sideHit(w.rngProc, i, p.techniqueId, p, damage);
    }
  }

  private hitCircle(
    p: ResolvedProc,
    x: number,
    y: number,
    r: number,
    damage: number,
    slowPct: number,
    stunSec: number,
  ): void {
    const w = this.w;
    const n = w.queryMonsters(x, y, r + w.maxMonsterRadius, this.hits);
    for (let k = 0; k < n; k++) {
      const i = this.hits[k] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const rr = r + w.monsterRadius(i);
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (stunSec > 0) w.stunMonster(i, stunSec);
      if (slowPct > 0) w.slowMonster(i, slowPct, SLOW_SEC);
      if (damage > 0) w.sideHit(w.rngProc, i, p.techniqueId, p, damage);
    }
  }
}

const SLOW_SEC = 2.5;
/** Đòn tự đặt hiệu ứng ở chỗ nó rơi xuống. */
const PLACED: ReadonlySet<ProcAct["do"]> = new Set(["strike", "dash", "rush", "pool"]);
