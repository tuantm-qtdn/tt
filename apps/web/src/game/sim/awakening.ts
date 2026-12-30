import {
  ELEMENTS,
  type ElementId,
  type Rng,
  ROOT_AWAKENING as R,
  rootShare,
  rootSource,
  spiritRootInfo,
} from "@tt/shared";
import { FxQueue } from "./events.ts";
import type { World } from "./world.ts";

const elementName = (id: ElementId) => ELEMENTS.find((e) => e.id === id)?.name ?? id;

/**
 * Linh căn thức tỉnh giữa trận. Mỗi hệ một hiệu ứng, sức mạnh chia đều cho số hệ. Đòn đánh và cái
 * chết chỉ được ghi nhận lúc xảy ra, việc đánh yêu thú dồn vào `update` như lớp Procs. Tu sĩ không có
 * linh căn (chơi thử, thử nghiệm) thì trận chạy y như không có lớp này.
 */
export class Awakening {
  /** 0 chưa thức tỉnh, 1 đã thức tỉnh, 2 đã mạnh lên. */
  stage: 0 | 1 | 2 = 0;
  /** Kiếm khí vừa bắn, để vẽ: điểm bắn và góc (nằm ở `size`). */
  readonly beams = new FxQueue(16);
  private readonly share: number;
  private readonly has: ReadonlySet<ElementId>;
  private readonly hits: Int32Array;
  private readonly slow: number;
  private readonly bossSlow: number;

  // Kim
  private beamWait = 0;
  private aim: number | null = null;
  // Mộc
  private nextHeal = 0;
  private rescueWait = 0;
  // Thủy
  private freezeWait: number = R.thuy.freezeEverySec;
  // Hỏa
  private readonly blasts: { x: number; y: number; dps: number }[] = [];
  private blastBudget = 0;
  // Thổ
  private shield = 0;
  private shieldWait = 0;
  private broken = false;

  constructor(
    private readonly w: World,
    readonly elements: readonly ElementId[],
    private readonly rng: Rng,
  ) {
    this.share = rootShare(elements);
    this.has = new Set(elements);
    this.hits = new Int32Array(elements.length > 0 ? w.capacity : 0);
    this.slow = 1 - (R.thuy.slowPct * this.share) / 100;
    this.bossSlow = 1 - (R.thuy.slowPct * this.share) / 200;
  }

  private on(e: ElementId, stage: 1 | 2 = 1): boolean {
    return this.stage >= stage && this.has.has(e);
  }

  /** Khiên còn lại so với sinh lực tối đa, để vẽ. */
  get shieldRatio(): number {
    return this.shield / this.w.maxHp;
  }

  /** Đang có vùng làm chậm quanh người, để vẽ. */
  get chilling(): boolean {
    return this.on("thuy");
  }

  /** Nhân tốc độ yêu thú cách người chơi `d`; boss chậm nhẹ hơn một nửa. */
  monsterSpeed(d: number, boss: boolean): number {
    if (!this.on("thuy") || d > R.thuy.radius) return 1;
    return boss ? this.bossSlow : this.slow;
  }

  /** Thần thông của tu sĩ vừa đánh trúng yêu thú i. */
  onHit(i: number, damage: number, crit: boolean): void {
    const w = this.w;
    if (crit && this.beamWait <= 0 && this.on("kim"))
      this.aim = Math.atan2((w.my[i] ?? 0) - w.py, (w.mx[i] ?? 0) - w.px);
    if (damage > 0 && this.on("hoa"))
      w.burnMonster(
        i,
        (damage * R.hoa.burnPct * this.share) / 100 / R.hoa.burnSec,
        R.hoa.burnSec,
        rootSource("hoa"),
      );
  }

  /** Yêu thú i sắp rời trận vì bị diệt. */
  onKill(i: number): void {
    if (!this.on("hoa", 2) || this.blasts.length >= R.hoa.blastsPerSec) return;
    const dps = this.w.burnOf(i);
    if (dps > 0) this.blasts.push({ x: this.w.mx[i] ?? 0, y: this.w.my[i] ?? 0, dps });
  }

  /** Khiên đỡ trước, trả phần sát thương còn lại. */
  absorb(damage: number): number {
    if (this.shield <= 0) return damage;
    const taken = Math.min(this.shield, damage);
    this.shield -= taken;
    if (this.shield <= 0) this.broken = true;
    return damage - taken;
  }

  update(dt: number): void {
    if (this.elements.length === 0) return;
    this.wake();
    if (this.stage === 0) return;
    if (this.has.has("kim")) this.kim(dt);
    if (this.has.has("moc")) this.moc(dt);
    if (this.has.has("thuy")) this.thuy(dt);
    if (this.has.has("hoa")) this.hoa(dt);
    if (this.has.has("tho")) this.tho(dt);
  }

  private wake(): void {
    const w = this.w;
    if (this.stage === 2) return;
    const at = this.stage;
    const due = w.rules.tower ? w.floorsCleared >= R.atFloor[at] : w.clock >= R.atSec[at];
    if (!due) return;
    this.stage = at === 0 ? 1 : 2;
    if (this.stage === 1) this.nextHeal = w.kills + R.moc.kills;
    const [only] = this.elements;
    const name =
      this.elements.length === 1 && only
        ? `${elementName(only)} linh căn`
        : spiritRootInfo({ elements: this.elements }).name;
    w.notice = this.stage === 1 ? `${name} thức tỉnh!` : `${name} đại thành!`;
    w.selfFx.push(w.fxIndex("holy-pillar"), w.px, w.py, 70);
  }

  private kim(dt: number): void {
    this.beamWait -= dt;
    if (this.aim === null) return;
    const aim = this.aim;
    this.aim = null;
    this.beamWait = R.kim.everySec;
    const n = this.stage === 2 ? R.kim.beams : 1;
    for (let k = 0; k < n; k++) {
      const a = aim + (k - (n - 1) / 2) * R.kim.spread;
      this.beams.push(0, this.w.px, this.w.py, a);
      this.lane(Math.cos(a), Math.sin(a));
    }
  }

  private moc(dt: number): void {
    const w = this.w;
    if (w.kills >= this.nextHeal) {
      this.nextHeal = w.kills + R.moc.kills;
      if (w.hp < w.maxHp) this.heal(R.moc.healPct, 36);
    }
    this.rescueWait -= dt;
    if (this.stage === 2 && this.rescueWait <= 0 && w.hp < w.maxHp * R.moc.below) {
      this.rescueWait = R.moc.rescueSec;
      this.heal(R.moc.rescuePct, 60);
    }
  }

  private heal(pct: number, size: number): void {
    const w = this.w;
    w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * pct * this.share) / 100);
    w.selfFx.push(w.fxIndex("healing-bloom"), w.px, w.py, size);
  }

  private thuy(dt: number): void {
    if (this.stage < 2) return;
    this.freezeWait -= dt;
    if (this.freezeWait > 0) return;
    this.freezeWait = R.thuy.freezeEverySec;
    const w = this.w;
    w.selfFx.push(w.fxIndex("frost-nova"), w.px, w.py, R.thuy.radius);
    this.around(w.px, w.py, R.thuy.radius, (i) => w.stunMonster(i, R.thuy.freezeSec * this.share));
  }

  private hoa(dt: number): void {
    // Lửa lan dây chuyền: mỗi giây chỉ nổ chừng này lần, phần dư đợi lượt sau.
    this.blastBudget = Math.min(1, this.blastBudget + R.hoa.blastsPerSec * dt);
    if (this.blastBudget < 1) return;
    const b = this.blasts.shift();
    if (!b) return;
    this.blastBudget = 0;
    const w = this.w;
    const by = { element: "hoa" } as const;
    w.fx.push(w.fxIndex("small-explosion"), b.x, b.y, R.hoa.blastRadius);
    this.around(b.x, b.y, R.hoa.blastRadius, (i) => {
      w.burnMonster(i, b.dps, R.hoa.burnSec, rootSource("hoa"));
      w.sideHit(this.rng, i, rootSource("hoa"), by, R.hoa.blastDamage * this.share);
    });
  }

  private tho(dt: number): void {
    const w = this.w;
    if (this.broken) {
      this.broken = false;
      if (this.stage === 2) {
        const by = { element: "tho" } as const;
        w.selfFx.push(w.fxIndex("ground-slam"), w.px, w.py, R.tho.blastRadius);
        this.around(w.px, w.py, R.tho.blastRadius, (i, dx, dy, d) => {
          if (!w.isBoss(i) && d > 1) {
            w.mx[i] = (w.mx[i] ?? 0) + (dx / d) * R.tho.shove;
            w.my[i] = (w.my[i] ?? 0) + (dy / d) * R.tho.shove;
          }
          w.sideHit(this.rng, i, rootSource("tho"), by, R.tho.blastDamage * this.share);
        });
      }
    }
    this.shieldWait -= dt;
    if (this.shieldWait > 0) return;
    this.shieldWait = R.tho.everySec;
    this.shield = (w.maxHp * R.tho.shieldPct * this.share) / 100;
    w.selfFx.push(w.fxIndex("shield-block"), w.px, w.py, 32);
  }

  /** Mọi yêu thú chạm vòng tròn; `f` được phép làm nó chết. */
  private around(
    x: number,
    y: number,
    r: number,
    f: (i: number, dx: number, dy: number, d: number) => void,
  ): void {
    const w = this.w;
    const n = w.queryMonsters(x, y, r + w.maxMonsterRadius, this.hits);
    for (let k = 0; k < n; k++) {
      const i = this.hits[k] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      const d = Math.hypot(dx, dy);
      if (d <= r + w.monsterRadius(i)) f(i, dx, dy, d);
    }
  }

  /** Kiếm khí xuyên mọi con trên đường thẳng từ tu sĩ theo hướng (dx, dy). */
  private lane(dx: number, dy: number): void {
    const { length, radius, damage } = R.kim;
    const w = this.w;
    this.around(w.px + (dx * length) / 2, w.py + (dy * length) / 2, length / 2 + radius, (i) => {
      const mx = (w.mx[i] ?? 0) - w.px;
      const my = (w.my[i] ?? 0) - w.py;
      const along = Math.min(length, Math.max(0, mx * dx + my * dy));
      if (Math.hypot(mx - dx * along, my - dy * along) > radius + w.monsterRadius(i)) return;
      w.sideHit(this.rng, i, rootSource("kim"), { element: "kim" }, damage * this.share);
    });
  }
}
