import { type ActiveSkill, GAME_DATA, SINGLE_SLOTS, type SkillStats } from "@tt/shared";
import type { World } from "./world.ts";

export const PROJECTILE_CAPACITY = 300;
export const AREA_CAPACITY = 96;
export const SUMMON_CAPACITY = 16;
export const MAX_SLOTS = SINGLE_SLOTS.length + GAME_DATA.runRules.maxActiveSkills;
/** Đòn xoay quanh người và vùng đọng lại đánh một yêu thú tối đa mỗi khoảng này. */
const REHIT_SEC = 0.35;
/** Đòn xoay: `area` là bán kính quỹ đạo, bản thân chiếc lá chỉ rộng ngần này phần của nó. */
const ORBIT_HIT_FRACTION = 0.5;
export const LINGER_TICK_SEC = 0.5;
/** Hào quang lâu từ chừng này thì đánh theo nhịp LINGER_TICK_SEC. */
export const AURA_LINGER_SEC = 1;
const TARGET_RANGE = 340;
const SUMMON_RANGE = 220;
const TAU = Math.PI * 2;
/** Đạn nổ của thần thông công pháp bay tối đa bấy nhiêu giây nếu không chạm gì. */
const FLY_SEC = 1.2;
/** Và chỉ nổ khi thân đạn chạm yêu thú, không nổ ngay khi yêu thú lọt vào vùng nổ. */
const FLY_RADIUS = 10;
/** Nửa góc của đòn quạt. */
const CONE_HALF = 0.75;
/** Nửa bề ngang của đòn tia, theo chiều dài. */
const BEAM_HALF = 0.14;
/** Tầm chọn mục tiêu của đòn quạt và tia: hơi quá tầm với một chút. */
const REACH_RANGE = 1.15;
/** Đoạn sét nối hai lần nhảy, để vẽ. */
export const LINK_CAPACITY = 48;
export const LINK_SEC = 0.18;
/** Tốc độ xoáy kéo yêu thú vào tâm, pixel mỗi giây; tinh anh bị kéo chậm hơn, boss đứng yên. */
const VORTEX_PULL = 90;
const VORTEX_ELITE = 0.4;
/** Tối đa bấy nhiêu tia trúng đòn mỗi bước, để hàng đợi hiệu ứng không tràn. */
const HIT_FX_PER_STEP = 4;

export const Shape = { Circle: 0, Cone: 1, Beam: 2 } as const;

/** Cách đạn di chuyển. */
export const Mode = { Free: 0, Homing: 1, FlyExplode: 2, Arc: 3, Orbit: 4 } as const;

/**
 * Thần thông đang lắp và mọi đạn, vùng nổ, linh thú của chúng (mục 1.8, T08).
 * Mỗi kiểu đòn trong dữ liệu ứng với một nhánh trong `fire`; thêm thần thông cùng kiểu chỉ cần thêm dữ liệu.
 */
export class Arsenal {
  readonly slotSkill: (ActiveSkill | null)[] = Array.from({ length: MAX_SLOTS }, () => null);
  readonly slotStats: (SkillStats | null)[] = Array.from({ length: MAX_SLOTS }, () => null);
  /** Số lần đã ra chiêu, để Phaser biết lúc nào tu sĩ vung tay. Mô phỏng không đọc. */
  casts = 0;
  private readonly slotCd = new Float32Array(MAX_SLOTS);

  // Đạn
  readonly px = new Float32Array(PROJECTILE_CAPACITY);
  readonly py = new Float32Array(PROJECTILE_CAPACITY);
  readonly pvx = new Float32Array(PROJECTILE_CAPACITY);
  readonly pvy = new Float32Array(PROJECTILE_CAPACITY);
  private readonly plife = new Float32Array(PROJECTILE_CAPACITY);
  private readonly pmax = new Float32Array(PROJECTILE_CAPACITY);
  /** Ô thần thông, -1 là trống. */
  readonly pslot = new Int8Array(PROJECTILE_CAPACITY).fill(-1);
  readonly pmode = new Uint8Array(PROJECTILE_CAPACITY);
  private readonly ptarget = new Int32Array(PROJECTILE_CAPACITY);
  private readonly ppierce = new Int16Array(PROJECTILE_CAPACITY);
  private readonly ptx = new Float32Array(PROJECTILE_CAPACITY);
  private readonly pty = new Float32Array(PROJECTILE_CAPACITY);
  private readonly psx = new Float32Array(PROJECTILE_CAPACITY);
  private readonly psy = new Float32Array(PROJECTILE_CAPACITY);
  private readonly pangle = new Float32Array(PROJECTILE_CAPACITY);
  /** Độ cao giả của đạn ném vòng cung, để vẽ. */
  readonly plift = new Float32Array(PROJECTILE_CAPACITY);
  /**
   * Lúc đạn p được đánh lại yêu thú i: ô p × sức chứa yêu thú + i. Nhớ đủ mọi con, vì nhớ vài con thì
   * đạn xuyên giữa bầy đông sẽ đánh lại cùng một con gần như mỗi khung hình.
   */
  private readonly prehit: Float32Array;
  projectiles = 0;

  // Vùng (nổ, trận pháp, vũng độc, hào quang)
  readonly ax = new Float32Array(AREA_CAPACITY);
  readonly ay = new Float32Array(AREA_CAPACITY);
  readonly ar = new Float32Array(AREA_CAPACITY);
  readonly alife = new Float32Array(AREA_CAPACITY);
  readonly amax = new Float32Array(AREA_CAPACITY);
  private readonly atick = new Float32Array(AREA_CAPACITY);
  readonly aslot = new Int8Array(AREA_CAPACITY).fill(-1);
  private readonly afollow = new Uint8Array(AREA_CAPACITY);
  private readonly alinger = new Uint8Array(AREA_CAPACITY);
  readonly ashape = new Uint8Array(AREA_CAPACITY);
  /** Hướng của quạt và tia. */
  readonly aangle = new Float32Array(AREA_CAPACITY);
  private readonly apull = new Uint8Array(AREA_CAPACITY);
  /** Tăng mỗi lần ô được dùng lại, để Phaser biết là vùng mới. */
  readonly aserial = new Uint32Array(AREA_CAPACITY);
  areas = 0;

  // Đoạn sét nhảy, chỉ để vẽ
  readonly lx1 = new Float32Array(LINK_CAPACITY);
  readonly ly1 = new Float32Array(LINK_CAPACITY);
  readonly lx2 = new Float32Array(LINK_CAPACITY);
  readonly ly2 = new Float32Array(LINK_CAPACITY);
  /** Ô chiêu đã phóng ra tia nối này. */
  readonly lslot = new Int8Array(LINK_CAPACITY);
  readonly llife = new Float32Array(LINK_CAPACITY);
  private lnext = 0;
  private hitFx = 0;

  // Linh thú
  readonly sx = new Float32Array(SUMMON_CAPACITY);
  readonly sy = new Float32Array(SUMMON_CAPACITY);
  readonly sslot = new Int8Array(SUMMON_CAPACITY).fill(-1);
  readonly scd = new Float32Array(SUMMON_CAPACITY);
  readonly starget = new Int32Array(SUMMON_CAPACITY).fill(-1);

  private readonly nearIdx = new Int32Array(16);
  private readonly nearD = new Float32Array(16);
  private readonly scratch = new Int32Array(128);
  private readonly chained: number[] = [];

  constructor(private readonly w: World) {
    this.prehit = new Float32Array(PROJECTILE_CAPACITY * w.capacity);
  }

  /** Phần hồi chiêu còn lại của một ô, 0 là sẵn sàng. */
  cooldownLeft(slot: number): number {
    const total = this.slotStats[slot]?.cooldown ?? 0;
    return total > 0 ? Math.min(1, Math.max(0, (this.slotCd[slot] ?? 0) / total)) : 0;
  }

  setSlots(skills: readonly (ActiveSkill | null)[], stats: readonly (SkillStats | null)[]): void {
    for (let s = 0; s < MAX_SLOTS; s++) {
      const before = this.slotSkill[s];
      const next = skills[s] ?? null;
      this.slotSkill[s] = next;
      this.slotStats[s] = stats[s] ?? null;
      if (before?.id !== next?.id) {
        // Đổi thần thông ở ô này (mới nhận hoặc dung hợp): bắn ngay, dọn đạn và linh thú cũ.
        this.slotCd[s] = 0;
        for (let p = 0; p < PROJECTILE_CAPACITY; p++)
          if (this.pslot[p] === s) this.freeProjectile(p);
        for (let k = 0; k < SUMMON_CAPACITY; k++) if (this.sslot[k] === s) this.sslot[k] = -1;
      }
    }
  }

  update(dt: number): void {
    this.hitFx = 0;
    for (let k = 0; k < LINK_CAPACITY; k++)
      if ((this.llife[k] ?? 0) > 0) this.llife[k] = (this.llife[k] ?? 0) - dt;
    for (let s = 0; s < MAX_SLOTS; s++) {
      const skill = this.slotSkill[s];
      const st = this.slotStats[s];
      if (!skill || !st) continue;
      if (skill.kind === "summon") this.keepSummons(s, st);
      this.slotCd[s] = (this.slotCd[s] ?? 0) - dt;
      if ((this.slotCd[s] ?? 0) <= 0 && this.fire(s, skill, st)) {
        this.slotCd[s] = st.cooldown;
        this.casts++;
        if (skill.cast) this.w.fx.push(this.w.fxIndex(skill.cast), this.w.px, this.w.py, 34);
      }
    }
    this.updateProjectiles(dt);
    this.updateAreas(dt);
    this.updateSummons(dt);
  }

  /** Được vẽ thêm một tia trúng đòn ở bước này không. */
  takeHitFx(): boolean {
    return this.hitFx++ < HIT_FX_PER_STEP;
  }

  /** Ra chiêu. Trả false nếu chưa có mục tiêu (giữ hồi chiêu sẵn sàng). */
  private fire(s: number, skill: ActiveSkill, st: SkillStats): boolean {
    const w = this.w;
    switch (skill.kind) {
      case "homing": {
        const n = this.nearest(w.px, w.py, TARGET_RANGE, Math.min(st.amount, this.nearIdx.length));
        if (n === 0) return false;
        for (let k = 0; k < st.amount; k++) {
          const t = this.nearIdx[k % n] ?? -1;
          const a = this.aimAngle(t) + (k >= n ? (k - n + 1) * 0.25 : 0);
          this.spawnProjectile(
            s,
            Mode.Homing,
            w.px,
            w.py,
            Math.cos(a) * st.speed,
            Math.sin(a) * st.speed,
            st,
            t,
          );
        }
        return true;
      }
      case "explosion": {
        if (st.speed > 0) {
          const n = this.nearest(
            w.px,
            w.py,
            TARGET_RANGE,
            Math.min(st.amount, this.nearIdx.length),
          );
          if (n === 0) return false;
          for (let k = 0; k < st.amount; k++) {
            const t = this.nearIdx[k % n] ?? -1;
            const a = this.aimAngle(t);
            const p = this.spawnProjectile(
              s,
              Mode.FlyExplode,
              w.px,
              w.py,
              Math.cos(a) * st.speed,
              Math.sin(a) * st.speed,
              st,
              t,
            );
            if (p >= 0) {
              // Hỏa Cầu Thuật vẫn nổ sau 0,2 giây, đúng như lúc cân bằng 15 giới; chiêu công pháp và chiêu tu sĩ bay tới nơi.
              if (skill.technique || skill.innate || skill.artifact) this.plife[p] = FLY_SEC;
              this.ptx[p] = w.mx[t] ?? w.px;
              this.pty[p] = w.my[t] ?? w.py;
            }
          }
          return true;
        }
        if (st.duration > 0) {
          // Trận pháp dưới chân.
          for (let k = 0; k < st.amount; k++) {
            const a = (k / st.amount) * TAU;
            const off = k === 0 ? 0 : st.area;
            this.spawnArea(
              s,
              w.px + Math.cos(a) * off,
              w.py + Math.sin(a) * off,
              st.area,
              st.duration,
              false,
              true,
            );
          }
          return true;
        }
        const n = this.nearest(w.px, w.py, st.area * 3, Math.min(st.amount, this.nearIdx.length));
        if (n === 0) return false;
        for (let k = 0; k < Math.min(n, st.amount); k++) {
          const t = this.nearIdx[k] ?? -1;
          this.spawnArea(s, w.mx[t] ?? 0, w.my[t] ?? 0, st.area, 0, false, false);
        }
        return true;
      }
      case "aura": {
        if (st.speed > 0) {
          // Lá xoay quanh người.
          const base = this.w.rngCombat.float(0, TAU);
          for (let k = 0; k < st.amount; k++) {
            const p = this.spawnProjectile(s, Mode.Orbit, w.px, w.py, 0, 0, st, -1);
            if (p >= 0) this.pangle[p] = base + (k / st.amount) * TAU;
          }
          return true;
        }
        if (w.alive === 0) return false;
        // Hào quang kéo dài thì đánh theo nhịp, ngắn thì chỉ một đòn.
        this.spawnArea(
          s,
          w.px,
          w.py,
          st.area,
          Math.max(st.duration, 0.15),
          true,
          st.duration >= AURA_LINGER_SEC,
        );
        return true;
      }
      case "lightning": {
        let fired = 0;
        for (let k = 0; k < st.amount; k++) {
          const t = this.randomInView();
          if (t < 0) break;
          this.spawnArea(s, w.mx[t] ?? 0, w.my[t] ?? 0, st.area, 0, false, false);
          fired++;
        }
        return fired > 0;
      }
      case "arc": {
        const n = this.nearest(w.px, w.py, TARGET_RANGE, this.nearIdx.length);
        if (n === 0) return false;
        for (let k = 0; k < st.amount; k++) {
          const t = this.nearIdx[w.rngCombat.int(0, n - 1)] ?? -1;
          const tx = w.mx[t] ?? w.px;
          const ty = w.my[t] ?? w.py;
          const p = this.spawnProjectile(s, Mode.Arc, w.px, w.py, 0, 0, st, -1);
          if (p >= 0) {
            this.ptx[p] = tx;
            this.pty[p] = ty;
            this.psx[p] = w.px;
            this.psy[p] = w.py;
            const flight = Math.max(0.25, Math.hypot(tx - w.px, ty - w.py) / Math.max(1, st.speed));
            this.plife[p] = flight;
            this.pmax[p] = flight;
          }
        }
        return true;
      }
      case "cone":
      case "beam": {
        if (this.nearest(w.px, w.py, st.area * REACH_RANGE + w.maxMonsterRadius, 1) === 0)
          return false;
        const a = this.aimAngle(this.nearIdx[0] ?? -1);
        const shape = skill.kind === "cone" ? Shape.Cone : Shape.Beam;
        // Trước, sau, rồi hai bên.
        for (let k = 0; k < st.amount; k++) {
          const turn = k < 2 ? k * Math.PI : ((k % 2 ? -1 : 1) * Math.PI) / 2;
          const area = this.spawnArea(
            s,
            w.px,
            w.py,
            st.area,
            st.duration,
            st.duration > 0,
            st.duration > 0,
          );
          if (area < 0) break;
          this.ashape[area] = shape;
          this.aangle[area] = a + turn;
        }
        return true;
      }
      case "chain": {
        if (this.nearest(w.px, w.py, TARGET_RANGE, 1) === 0) return false;
        this.chain(s, st, this.nearIdx[0] ?? -1);
        return true;
      }
      case "vortex": {
        const n = this.nearest(
          w.px,
          w.py,
          TARGET_RANGE,
          Math.min(st.amount * 3, this.nearIdx.length),
        );
        if (n === 0) return false;
        for (let k = 0; k < st.amount; k++) {
          // Mỗi xoáy mở ở một chỗ cách nhau trong đám gần nhất.
          const t = this.nearIdx[Math.min(n - 1, k * 3)] ?? -1;
          const area = this.spawnArea(
            s,
            w.mx[t] ?? 0,
            w.my[t] ?? 0,
            st.area,
            st.duration,
            false,
            true,
          );
          if (area >= 0) this.apull[area] = 1;
        }
        return true;
      }
      case "summon":
        // Linh thú tự đánh theo hồi chiêu riêng trong updateSummons.
        return true;
    }
  }

  /** Sét nhảy từ `first` qua tối đa `amount` con, mỗi con một lần, mỗi bước nhảy trong tầm `area`. */
  private chain(s: number, st: SkillStats, first: number): void {
    const w = this.w;
    const skill = this.slotSkill[s];
    const done = this.chained;
    done.length = 0;
    let x = w.px;
    let y = w.py;
    let t = first;
    while (t >= 0 && done.length < st.amount) {
      done.push(t);
      const tx = w.mx[t] ?? 0;
      const ty = w.my[t] ?? 0;
      const l = this.lnext;
      this.lnext = (l + 1) % LINK_CAPACITY;
      this.lx1[l] = x;
      this.ly1[l] = y;
      this.lx2[l] = tx;
      this.ly2[l] = ty;
      this.lslot[l] = s;
      this.llife[l] = LINK_SEC;
      if (skill?.fx) w.fx.push(w.fxIndex(skill.fx), tx, ty, 24);
      w.hitMonster(t, s, 0);
      x = tx;
      y = ty;
      t = -1;
      let best = st.area * st.area;
      for (let i = 0; i < w.capacity; i++) {
        if (!w.malive[i] || done.includes(i)) continue;
        const dx = (w.mx[i] ?? 0) - x;
        const dy = (w.my[i] ?? 0) - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) [best, t] = [d2, i];
      }
    }
  }

  private aimAngle(t: number): number {
    const w = this.w;
    if (t < 0) return w.facing < 0 ? Math.PI : 0;
    return Math.atan2((w.my[t] ?? 0) - w.py, (w.mx[t] ?? 0) - w.px);
  }

  /** Ghi k yêu thú gần nhất trong tầm vào nearIdx (gần trước). Trả số đã ghi. */
  private nearest(x: number, y: number, range: number, k: number): number {
    const w = this.w;
    const idx = this.nearIdx;
    const dist = this.nearD;
    let n = 0;
    const r2 = range * range;
    for (let i = 0; i < w.capacity; i++) {
      if (!w.malive[i]) continue;
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      if (n < k) n++;
      else if (d2 >= (dist[n - 1] ?? Infinity)) continue;
      let j = n - 1;
      while (j > 0 && (dist[j - 1] ?? 0) > d2) {
        dist[j] = dist[j - 1] ?? 0;
        idx[j] = idx[j - 1] ?? -1;
        j--;
      }
      dist[j] = d2;
      idx[j] = i;
    }
    return n;
  }

  private randomInView(): number {
    const w = this.w;
    if (w.alive === 0) return -1;
    const hw = w.viewW / 2;
    const hh = w.viewH / 2;
    let i = w.rngCombat.int(0, w.capacity - 1);
    for (let k = 0; k < w.capacity; k++, i = (i + 1) % w.capacity) {
      if (!w.malive[i]) continue;
      if (Math.abs((w.mx[i] ?? 0) - w.px) <= hw && Math.abs((w.my[i] ?? 0) - w.py) <= hh) return i;
    }
    return -1;
  }

  private spawnProjectile(
    s: number,
    mode: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    st: SkillStats,
    target: number,
  ): number {
    let p = -1;
    for (let k = 0; k < PROJECTILE_CAPACITY; k++) {
      if (this.pslot[k] === -1) {
        p = k;
        break;
      }
    }
    if (p < 0) return -1;
    this.pslot[p] = s;
    this.pmode[p] = mode;
    this.px[p] = x;
    this.py[p] = y;
    this.pvx[p] = vx;
    this.pvy[p] = vy;
    const life = Math.max(0.2, st.duration);
    this.plife[p] = life;
    this.pmax[p] = life;
    this.ptarget[p] = target;
    this.ppierce[p] = st.pierce;
    this.plift[p] = 0;
    this.prehit.fill(0, p * this.w.capacity, (p + 1) * this.w.capacity);
    this.projectiles++;
    return p;
  }

  private freeProjectile(p: number): void {
    if (this.pslot[p] === -1) return;
    this.pslot[p] = -1;
    this.projectiles--;
  }

  /** true nếu đạn p vừa đánh yêu thú i gần đây. */
  private recentlyHit(p: number, i: number): boolean {
    return this.w.t < (this.prehit[p * this.w.capacity + i] ?? 0);
  }

  private rememberHit(p: number, i: number): void {
    this.prehit[p * this.w.capacity + i] = this.w.t + REHIT_SEC;
  }

  private updateProjectiles(dt: number): void {
    const w = this.w;
    for (let p = 0; p < PROJECTILE_CAPACITY; p++) {
      const s = this.pslot[p] ?? -1;
      if (s < 0) continue;
      const st = this.slotStats[s];
      if (!st) {
        this.freeProjectile(p);
        continue;
      }
      this.plife[p] = (this.plife[p] ?? 0) - dt;
      const mode = this.pmode[p];

      if (mode === Mode.Arc) {
        const total = this.pmax[p] ?? 1;
        const k = 1 - Math.max(0, this.plife[p] ?? 0) / total;
        this.px[p] = (this.psx[p] ?? 0) + ((this.ptx[p] ?? 0) - (this.psx[p] ?? 0)) * k;
        this.py[p] = (this.psy[p] ?? 0) + ((this.pty[p] ?? 0) - (this.psy[p] ?? 0)) * k;
        this.plift[p] = Math.sin(k * Math.PI) * 48;
        if ((this.plife[p] ?? 0) <= 0) {
          this.spawnArea(
            s,
            this.px[p] ?? 0,
            this.py[p] ?? 0,
            st.area,
            st.duration,
            false,
            st.duration > 0,
          );
          this.freeProjectile(p);
        }
        continue;
      }

      if ((this.plife[p] ?? 0) <= 0) {
        if (mode === Mode.FlyExplode)
          this.spawnArea(
            s,
            this.px[p] ?? 0,
            this.py[p] ?? 0,
            st.area,
            st.duration,
            false,
            st.duration > 0,
          );
        this.freeProjectile(p);
        continue;
      }

      if (mode === Mode.Orbit) {
        const a = (this.pangle[p] ?? 0) + (st.speed / Math.max(16, st.area)) * dt;
        this.pangle[p] = a;
        this.px[p] = w.px + Math.cos(a) * st.area;
        this.py[p] = w.py + Math.sin(a) * st.area;
      } else {
        if (mode === Mode.Homing) {
          let t = this.ptarget[p] ?? -1;
          if (t >= 0 && !w.malive[t]) {
            t =
              this.nearest(this.px[p] ?? 0, this.py[p] ?? 0, 160, 1) > 0
                ? (this.nearIdx[0] ?? -1)
                : -1;
            this.ptarget[p] = t;
          }
          if (t >= 0) {
            // Bẻ lái về mục tiêu, giữ nguyên tốc độ.
            const dx = (w.mx[t] ?? 0) - (this.px[p] ?? 0);
            const dy = (w.my[t] ?? 0) - (this.py[p] ?? 0);
            const d = Math.hypot(dx, dy) || 1;
            const turn = Math.min(1, 10 * dt);
            const vx = (this.pvx[p] ?? 0) * (1 - turn) + (dx / d) * st.speed * turn;
            const vy = (this.pvy[p] ?? 0) * (1 - turn) + (dy / d) * st.speed * turn;
            const v = Math.hypot(vx, vy) || 1;
            this.pvx[p] = (vx / v) * st.speed;
            this.pvy[p] = (vy / v) * st.speed;
          }
        }
        this.px[p] = (this.px[p] ?? 0) + (this.pvx[p] ?? 0) * dt;
        this.py[p] = (this.py[p] ?? 0) + (this.pvy[p] ?? 0) * dt;
      }

      // Va chạm.
      const x = this.px[p] ?? 0;
      const y = this.py[p] ?? 0;
      const reach =
        mode === Mode.Orbit
          ? st.area * ORBIT_HIT_FRACTION
          : mode === Mode.FlyExplode && (this.slotSkill[s]?.technique || this.slotSkill[s]?.innate)
            ? FLY_RADIUS
            : st.area;
      const n = w.queryMonsters(x, y, reach + w.maxMonsterRadius, this.scratch);
      for (let k = 0; k < n; k++) {
        const i = this.scratch[k] ?? -1;
        if (i < 0 || !w.malive[i] || this.recentlyHit(p, i)) continue;
        const r = reach + w.monsterRadius(i);
        const dx = (w.mx[i] ?? 0) - x;
        const dy = (w.my[i] ?? 0) - y;
        if (dx * dx + dy * dy > r * r) continue;
        if (mode === Mode.FlyExplode) {
          this.spawnArea(s, x, y, st.area, st.duration, false, st.duration > 0);
          this.freeProjectile(p);
          break;
        }
        this.rememberHit(p, i);
        w.hitMonster(i, s, 0);
        if (mode !== Mode.Orbit) {
          this.ppierce[p] = (this.ppierce[p] ?? 1) - 1;
          if ((this.ppierce[p] ?? 0) <= 0) {
            this.freeProjectile(p);
            break;
          }
        }
      }
    }
  }

  private spawnArea(
    s: number,
    x: number,
    y: number,
    r: number,
    life: number,
    follow: boolean,
    linger: boolean,
  ): number {
    let a = -1;
    for (let k = 0; k < AREA_CAPACITY; k++) {
      if (this.aslot[k] === -1) {
        a = k;
        break;
      }
    }
    if (a < 0) return -1;
    this.aslot[a] = s;
    this.ashape[a] = Shape.Circle;
    this.apull[a] = 0;
    this.ax[a] = x;
    this.ay[a] = y;
    this.ar[a] = r;
    const visible = Math.max(life, 0.2);
    this.alife[a] = visible;
    this.amax[a] = visible;
    this.afollow[a] = follow ? 1 : 0;
    this.alinger[a] = linger ? 1 : 0;
    this.atick[a] = 0;
    this.aserial[a] = (this.aserial[a] ?? 0) + 1;
    this.areas++;
    return a;
  }

  private updateAreas(dt: number): void {
    const w = this.w;
    for (let a = 0; a < AREA_CAPACITY; a++) {
      const s = this.aslot[a] ?? -1;
      if (s < 0) continue;
      if (this.afollow[a]) {
        this.ax[a] = w.px;
        this.ay[a] = w.py;
      }
      this.atick[a] = (this.atick[a] ?? 0) - dt;
      if ((this.atick[a] ?? 0) <= 0) {
        // Vùng một lần chỉ đánh ở bước đầu; vùng đọng lại đánh mỗi LINGER_TICK_SEC.
        this.atick[a] = this.alinger[a] ? LINGER_TICK_SEC : Infinity;
        const shape = this.ashape[a] ?? Shape.Circle;
        this.damageArea(
          s,
          this.ax[a] ?? 0,
          this.ay[a] ?? 0,
          this.ar[a] ?? 0,
          this.afollow[a] === 1 && !this.alinger[a],
          shape,
          this.aangle[a] ?? 0,
        );
      }
      if (this.apull[a]) this.pull(this.ax[a] ?? 0, this.ay[a] ?? 0, this.ar[a] ?? 0, dt);
      this.alife[a] = (this.alife[a] ?? 0) - dt;
      if ((this.alife[a] ?? 0) <= 0) {
        this.aslot[a] = -1;
        this.areas--;
      }
    }
  }

  /** Kéo yêu thú trong vòng về tâm, nhưng không dồn hết vào một điểm. */
  private pull(x: number, y: number, r: number, dt: number): void {
    const w = this.w;
    const n = w.queryMonsters(x, y, r, this.scratch);
    for (let k = 0; k < n; k++) {
      const i = this.scratch[k] ?? -1;
      if (i < 0 || !w.malive[i] || w.isBoss(i)) continue;
      const dx = x - (w.mx[i] ?? 0);
      const dy = y - (w.my[i] ?? 0);
      const d = Math.hypot(dx, dy);
      if (d < 12 || d > r) continue;
      const step = Math.min(d - 12, VORTEX_PULL * w.eliteMoves.pullTaken(i, VORTEX_ELITE) * dt);
      w.mx[i] = (w.mx[i] ?? 0) + (dx / d) * step;
      w.my[i] = (w.my[i] ?? 0) + (dy / d) * step;
    }
  }

  private damageArea(
    s: number,
    x: number,
    y: number,
    r: number,
    knockback: boolean,
    shape: number = Shape.Circle,
    angle = 0,
  ): void {
    const w = this.w;
    const n = w.queryMonsters(x, y, r + w.maxMonsterRadius, this.scratch);
    for (let k = 0; k < n; k++) {
      const i = this.scratch[k] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const rr = r + w.monsterRadius(i);
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (shape !== Shape.Circle && !inShape(shape, dx, dy, r, angle, w.monsterRadius(i))) continue;
      w.hitMonster(i, s, knockback ? 16 : 0);
    }
  }

  private keepSummons(s: number, st: SkillStats): void {
    let have = 0;
    for (let k = 0; k < SUMMON_CAPACITY; k++) if (this.sslot[k] === s) have++;
    for (let k = 0; k < SUMMON_CAPACITY && have < st.amount; k++) {
      if (this.sslot[k] !== -1) continue;
      this.sslot[k] = s;
      const a = (have / st.amount) * TAU;
      this.sx[k] = this.w.px + Math.cos(a) * 24;
      this.sy[k] = this.w.py + Math.sin(a) * 24;
      this.scd[k] = 0;
      this.starget[k] = -1;
      have++;
    }
  }

  private updateSummons(dt: number): void {
    const w = this.w;
    for (let k = 0; k < SUMMON_CAPACITY; k++) {
      const s = this.sslot[k] ?? -1;
      if (s < 0) continue;
      const st = this.slotStats[s];
      if (!st) {
        this.sslot[k] = -1;
        continue;
      }
      this.scd[k] = (this.scd[k] ?? 0) - dt;
      let t = this.starget[k] ?? -1;
      if (t < 0 || !w.malive[t]) {
        t =
          this.nearest(this.sx[k] ?? 0, this.sy[k] ?? 0, SUMMON_RANGE, 1) > 0
            ? (this.nearIdx[0] ?? -1)
            : -1;
        this.starget[k] = t;
      }
      // Không có mục tiêu thì chạy theo người chơi, xếp vòng quanh.
      const ang = (k / SUMMON_CAPACITY) * TAU;
      const gx = t >= 0 ? (w.mx[t] ?? 0) : w.px + Math.cos(ang) * 32;
      const gy = t >= 0 ? (w.my[t] ?? 0) : w.py + Math.sin(ang) * 32;
      const dx = gx - (this.sx[k] ?? 0);
      const dy = gy - (this.sy[k] ?? 0);
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        const step = Math.min(d, st.speed * (t >= 0 ? 1.6 : 1.2) * dt);
        this.sx[k] = (this.sx[k] ?? 0) + (dx / d) * step;
        this.sy[k] = (this.sy[k] ?? 0) + (dy / d) * step;
      }
      if (t >= 0 && d < st.area + w.monsterRadius(t) && (this.scd[k] ?? 0) <= 0) {
        this.scd[k] = st.cooldown;
        this.damageArea(s, this.sx[k] ?? 0, this.sy[k] ?? 0, st.area, false);
        const skill = this.slotSkill[s];
        if (skill)
          this.w.fx.push(
            this.w.fxIndex(skill.hit ?? "hit-spark"),
            this.sx[k] ?? 0,
            this.sy[k] ?? 0,
            st.area,
          );
      }
    }
  }
}

/** Yêu thú lệch (dx, dy) so với gốc có chạm quạt hoặc tia hướng `angle` không. Tầm xa đã xét trước. */
function inShape(
  shape: number,
  dx: number,
  dy: number,
  r: number,
  angle: number,
  radius: number,
): boolean {
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const across = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
  if (shape === Shape.Beam) return along > -radius && across < r * BEAM_HALF + radius;
  // Sát người thì trúng hết; xa hơn thì nới góc theo bán kính yêu thú.
  const d = Math.hypot(dx, dy);
  if (d < radius + 14) return true;
  return (
    Math.acos(Math.max(-1, Math.min(1, along / d))) < CONE_HALF + Math.asin(Math.min(1, radius / d))
  );
}
