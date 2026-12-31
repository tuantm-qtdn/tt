import type { ZoneMechanic } from "@tt/shared";
import type { Rng } from "@tt/shared";
import type { World } from "./world.ts";

export const POOL_CAPACITY = 8;
export const RIFT_CAPACITY = 6;
const TAU = Math.PI * 2;
/** Vũng, khe, linh đăng cách tường phòng tháp ít nhất chừng này. */
const ROOM_MARGIN = 40;
/** Sau khi bị khe không gian kéo đi, miễn kéo tiếp ngần này giây. */
const RIFT_COOLDOWN = 1.2;
/** Kiếm bay dọc làn trong ngần này giây; chém ngay khi bắt đầu bay. */
export const LANE_FLY_SEC = 0.35;
/** Trụ chiêu hồn cách xa hơn ngần này thì mọc lại gần người chơi. */
const PILLAR_FAR = 620;
/** Lõi hố đen bào máu yêu thú mỗi nhịp này. */
const CRUSH_SEC = 0.25;
/** Đại trận chỉ thiêu yêu thú quanh người chơi trong tầm này. */
const SHELTER_REACH = 500;
/** Bánh răng thứ hai trở đi lăn lệch người chơi tối đa ngần này. */
const GEAR_SPREAD = 190;
/** Tên mùa và việc nên làm, báo lúc đổi mùa. */
export const SEASON_NOTICE = [
  "Xuân sang: vạn vật hồi máu",
  "Hạ sang: đánh đau hơn, trúng đòn cũng đau hơn",
  "Thu sang: linh khí rơi nhiều hơn",
  "Đông sang: vạn vật chậm lại",
] as const;
export const Season = { Spring: 0, Summer: 1, Autumn: 2, Winter: 3 } as const;
/** Thứ tự ba cổng trong poolX, poolY. */
export const Gate = { Life: 0, Wound: 1, Death: 2 } as const;
const GATES = 3;
/** Phần hệ số sát thương của độ khó không áp lên đòn của giới (số mũ). */
const HAZARD_EASE = 0.84;

/**
 * Cơ chế riêng của từng giới (mục 1.8, T28). Chạy chung bước cố định với World,
 * dùng RNG nhánh "hazard" nên giới không có cơ chế không đổi dãy số của trận.
 * Sát thương ghi trong dữ liệu là phần sinh lực tối đa của người chơi.
 */
export class Hazards {
  readonly mech: ZoneMechanic | undefined;
  // Vũng độc, hố lưu sa, linh đăng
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
  // Trận nhãn, trụ chiêu hồn, hố đen: mỗi giới chỉ có một điểm.
  spotX = 0;
  spotY = 0;
  /** Trận nhãn và hố đen: giây còn lại; trụ chiêu hồn: 1 là đang đứng, 0 là không có. */
  spotLeft = 0;
  /** Giây đã đứng phá trụ chiêu hồn. */
  breakProgress = 0;
  private crushIn = 0;
  // Sương mù
  sight = 0;
  litLeft = 0;
  // Kiếm trận: các làn song song cách đều, làn giữa đi qua (laneX, laneY)
  laneX = 0;
  laneY = 0;
  laneAngle = 0;
  /** Giây còn báo trước; hết thì chém. */
  laneWarn = 0;
  laneFly = 0;
  // Quang luân: tâm ở (spotX, spotY)
  wheelAngle = 0;
  wheelDir = 1;
  // Bánh răng: vị trí ở poolX, poolY; poolLife là giây còn lăn
  readonly gearAngle = new Float32Array(POOL_CAPACITY);
  /** Giây còn báo trước của đợt bánh răng. */
  gearWarn = 0;
  // Biển sâu
  air = 0;
  /** Bốn mùa: mùa đang chạy, theo thứ tự Season; -1 ở giới khác. */
  season = -1;
  // Thiên Môn: ba cổng ở poolX, poolY; spotLeft là giây còn mở
  /** Giây yêu thú còn nhanh (Sinh môn), và giây còn tăng sát thương (Thương môn). */
  hasteLeft = 0;
  mightLeft = 0;
  private readonly fxLightning: number;
  private readonly fxRevive: number;
  private readonly fxBubbles: number;
  private readonly fxLife: number;
  private readonly fxSweep: number;

  constructor(
    private readonly w: World,
    private readonly rng: Rng,
  ) {
    this.mech = w.zone.mechanic;
    this.fxLightning = w.fxIndex("lightning-strike");
    this.fxRevive = w.fxIndex("hon-day");
    this.fxBubbles = w.fxIndex("bubbles");
    this.fxLife = w.fxIndex("healing-bloom");
    this.fxSweep = w.fxIndex("ground-slam");
    const m = this.mech;
    if (m?.kind === "tide") this.tideRadius = m.maxRadius;
    if (m?.kind === "lava" || m?.kind === "lightning") this.timer = m.everySec;
    if (m?.kind === "tribulation") this.timer = m.everySec;
    if (m?.kind === "swordLanes" || m?.kind === "soulPillar") this.timer = m.everySec;
    if (m?.kind === "shelter" || m?.kind === "blackHole") this.timer = m.everySec;
    if (m?.kind === "sunWheel" || m?.kind === "gears") this.timer = m.everySec;
    if (m?.kind === "gates") this.timer = m.everySec;
    if (m?.kind === "seasons") this.season = Season.Spring;
    if (m?.kind === "fog") this.sight = m.sight;
    if (m?.kind === "breath") this.air = m.maxSec;
  }

  /**
   * Đòn của giới tính theo phần sinh lực nên không yếu đi khi người chơi mạnh lên. Vì vậy ở độ khó
   * cao chỉ nhỉnh thêm chừng 12% mỗi bậc: chia bớt trước vì hurtPlayer sẽ nhân đủ hệ số.
   */
  private damage(fraction: number): number {
    return (this.w.maxHp * fraction) / this.w.rules.damageMult ** HAZARD_EASE;
  }

  get poolCount(): number {
    const m = this.mech;
    if (m?.kind === "poisonPools" || m?.kind === "quicksand")
      return Math.min(POOL_CAPACITY, m.count);
    if (m?.kind === "gears") return Math.min(POOL_CAPACITY, m.count);
    if (m?.kind === "breath") return Math.min(POOL_CAPACITY, m.bubbles);
    if (m?.kind === "gates") return GATES;
    return m?.kind === "fog" ? Math.min(POOL_CAPACITY, m.lamps) : 0;
  }

  private inPool(x: number, y: number, radius: number): boolean {
    for (let k = 0; k < this.poolCount; k++) {
      if ((this.poolLife[k] ?? 0) <= 0) continue;
      const dx = x - (this.poolX[k] ?? 0);
      const dy = y - (this.poolY[k] ?? 0);
      if (dx * dx + dy * dy < radius * radius) return true;
    }
    return false;
  }

  /** Nhân tốc độ chạy của người chơi tại chỗ đang đứng. */
  playerSpeed(): number {
    const m = this.mech;
    if (m?.kind === "seasons") return this.season === Season.Winter ? m.playerSpeed : 1;
    return m?.kind === "quicksand" && this.inPool(this.w.px, this.w.py, m.radius)
      ? m.playerSpeed
      : 1;
  }

  /** Nhân tốc độ của yêu thú đang ở (x, y). */
  monsterSpeed(x: number, y: number): number {
    const m = this.mech;
    if (m?.kind === "soulPillar") return this.spotLeft > 0 ? m.speedMult : 1;
    if (m?.kind === "seasons") return this.season === Season.Winter ? m.monsterSpeed : 1;
    if (m?.kind === "gates") return this.hasteLeft > 0 ? m.haste : 1;
    return m?.kind === "quicksand" && this.inPool(x, y, m.radius) ? m.monsterSpeed : 1;
  }

  /** Đang có lợi thế và rủi ro sát thương: mùa Hạ, hoặc vừa qua Thương môn. */
  private get fierce(): { might: number; hurt: number } | null {
    const m = this.mech;
    if (m?.kind === "seasons") return this.season === Season.Summer ? m : null;
    return m?.kind === "gates" && this.mightLeft > 0 ? m : null;
  }
  /** Nhân sát thương người chơi gây ra. */
  might(): number {
    return this.fierce?.might ?? 1;
  }
  /** Nhân sát thương yêu thú gây cho người chơi. */
  hurt(): number {
    return this.fierce?.hurt ?? 1;
  }
  /** Nhân linh khí yêu thú rơi ra. */
  xpMult(): number {
    const m = this.mech;
    return m?.kind === "seasons" && this.season === Season.Autumn ? m.xpMult : 1;
  }

  /** Khoảng cách từ (x, y) tới giữa làn kiếm gần nhất; vô cực khi không có loạt nào. */
  laneGap(x: number, y: number): number {
    const m = this.mech;
    if (m?.kind !== "swordLanes") return Infinity;
    const across =
      (y - this.laneY) * Math.cos(this.laneAngle) - (x - this.laneX) * Math.sin(this.laneAngle);
    const half = (m.lanes - 1) / 2;
    const lane = Math.max(-half, Math.min(half, Math.round(across / m.spacing + half) - half));
    return Math.abs(across - lane * m.spacing);
  }

  /** Khoảng cách từ (x, y) tới giữa tia quang gần nhất sau `ahead` giây; vô cực khi không có. */
  beamGap(x: number, y: number, ahead = 0): number {
    const m = this.mech;
    if (m?.kind !== "sunWheel" || this.spotLeft <= 0) return Infinity;
    const dx = x - this.spotX;
    const dy = y - this.spotY;
    const d = Math.hypot(dx, dy);
    if (d > m.reach) return Infinity;
    const step = TAU / m.arms;
    const turn = Math.atan2(dy, dx) - this.wheelAngle - this.wheelDir * m.spin * ahead;
    const off = Math.abs(turn - Math.round(turn / step) * step);
    return off < Math.PI / 2 ? d * Math.sin(off) : d;
  }

  /** Khoảng cách từ (x, y) tới bánh răng thứ k sau `ahead` giây; lúc báo trước là tới đường lăn. */
  gearGap(k: number, x: number, y: number, ahead = 0): number {
    const m = this.mech;
    const life = this.poolLife[k] ?? 0;
    if (m?.kind !== "gears" || life <= 0) return Infinity;
    const cos = Math.cos(this.gearAngle[k] ?? 0);
    const sin = Math.sin(this.gearAngle[k] ?? 0);
    const dx = x - (this.poolX[k] ?? 0);
    const dy = y - (this.poolY[k] ?? 0);
    const along = dx * cos + dy * sin;
    const from = this.gearWarn > 0 ? 0 : m.speed * ahead;
    const at = Math.max(from, Math.min(this.gearWarn > 0 ? m.length : from, along));
    return Math.hypot(along - at, dy * cos - dx * sin);
  }

  /** Đặt điểm của giới cách người chơi `distance`, tránh vật cản để luôn tới được. */
  private placeSpot(distance: number): void {
    const w = this.w;
    const a = this.rng.float(0, TAU);
    w.obstacles.resolve(
      w.px + Math.cos(a) * distance,
      w.py + Math.sin(a) * distance,
      w.playerRadius,
    );
    this.spotX = w.obstacles.x;
    this.spotY = w.obstacles.y;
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
            null,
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
              null,
              0.3,
              this.fxLightning,
            );
          }
        }
        break;
      }
      case "swordLanes": {
        if (this.laneFly > 0) this.laneFly -= dt;
        if (this.laneWarn > 0) {
          this.laneWarn -= dt;
          if (this.laneWarn > 0) break;
          this.laneFly = LANE_FLY_SEC;
          const half = m.width / 2;
          // Chạm mép làn vẫn thoát: chỉ trúng khi quá nửa thân ở trong.
          if (this.laneGap(w.px, w.py) < half) w.hurtPlayer(this.damage(m.damage), true);
          w.eachMonster((i, x, y, r) => {
            if (this.laneGap(x, y) < half + r) w.chipMonster(i, m.monsterHpFraction);
          });
          break;
        }
        this.timer -= dt;
        if (this.timer > 0) break;
        this.timer += m.everySec;
        this.laneX = w.px;
        this.laneY = w.py;
        this.laneAngle = this.rng.float(0, Math.PI);
        this.laneWarn = m.delay;
        break;
      }
      case "soulPillar": {
        if (this.spotLeft <= 0) {
          this.timer -= dt;
          if (this.timer > 0) break;
          this.timer = m.everySec;
          this.placeSpot(m.distance);
          this.spotLeft = 1;
          this.breakProgress = 0;
          w.notice = "Trụ chiêu hồn mọc lên!";
          break;
        }
        const d = Math.hypot(w.px - this.spotX, w.py - this.spotY);
        if (d > PILLAR_FAR) this.placeSpot(m.distance);
        else if (d < m.radius) this.breakProgress += dt;
        if (this.breakProgress < m.breakSec) break;
        this.spotLeft = 0;
        const r2 = m.blastRadius * m.blastRadius;
        w.eachMonster((i, x, y) => {
          const dx = x - this.spotX;
          const dy = y - this.spotY;
          if (dx * dx + dy * dy < r2) w.chipMonster(i, m.monsterHpFraction);
        });
        w.hp = Math.min(w.maxHp, w.hp + w.maxHp * m.healFraction);
        w.fx.push(this.fxRevive, this.spotX, this.spotY, m.blastRadius / 2);
        w.notice = "Đã phá trụ chiêu hồn!";
        break;
      }
      case "fog": {
        for (let k = 0; k < this.poolCount; k++) {
          const life = (this.poolLife[k] ?? 0) - dt;
          this.poolLife[k] = life;
          if (life <= 0) {
            this.placeAround(this.poolX, this.poolY, this.poolLife, k, m.lampLifeSec, 160, 330);
            w.obstacles.resolve(this.poolX[k] ?? 0, this.poolY[k] ?? 0, w.playerRadius);
            this.poolX[k] = w.obstacles.x;
            this.poolY[k] = w.obstacles.y;
            continue;
          }
          const dx = w.px - (this.poolX[k] ?? 0);
          const dy = w.py - (this.poolY[k] ?? 0);
          const r = m.lampRadius + w.playerRadius;
          if (dx * dx + dy * dy > r * r) continue;
          this.poolLife[k] = 0;
          this.litLeft = m.litSec;
          w.fx.push(w.fxIndex("level-up"), w.px, w.py, 40);
          const r2 = m.stunRadius * m.stunRadius;
          w.eachMonster((i, x, y) => {
            const ex = x - w.px;
            const ey = y - w.py;
            if (ex * ex + ey * ey < r2) w.stunMonster(i, m.stunSec);
          });
        }
        if (this.litLeft > 0) this.litLeft -= dt;
        const thick = w.encounters.moves.dim > 0 ? 0.65 : 1;
        const want = (this.litLeft > 0 ? m.litSight : m.sight) * thick;
        this.sight += (want - this.sight) * Math.min(1, dt * 3);
        break;
      }
      case "shelter": {
        if (this.spotLeft > 0) {
          this.spotLeft -= dt;
          if (this.spotLeft > 0) break;
          const r2 = m.radius * m.radius;
          const outside = (x: number, y: number) => {
            const dx = x - this.spotX;
            const dy = y - this.spotY;
            return dx * dx + dy * dy > r2;
          };
          if (outside(w.px, w.py)) w.hurtPlayer(this.damage(m.damage), true);
          w.eachMonster((i, x, y) => {
            if (outside(x, y) && Math.hypot(x - w.px, y - w.py) < SHELTER_REACH)
              w.chipMonster(i, m.monsterHpFraction);
          });
          const fire = w.fxIndex("fire-burst");
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU;
            const d = m.radius + 90;
            w.fx.push(fire, this.spotX + Math.cos(a) * d, this.spotY + Math.sin(a) * d, 70);
          }
          break;
        }
        this.timer -= dt;
        if (this.timer > 0) break;
        this.timer += m.everySec;
        this.placeSpot(m.distance);
        this.spotLeft = m.warnSec;
        w.notice = "Đại trận khởi động! Vào trận nhãn!";
        break;
      }
      case "quicksand": {
        for (let k = 0; k < this.poolCount; k++) {
          const life = (this.poolLife[k] ?? 0) - dt;
          this.poolLife[k] = life;
          if (life <= 0)
            this.placeAround(this.poolX, this.poolY, this.poolLife, k, m.lifeSec, 130, 340);
        }
        this.standSec = this.inPool(w.px, w.py, m.radius) ? this.standSec + dt : 0;
        if (this.standSec > m.graceSec) w.drainHp(w.maxHp * m.dps * dt);
        break;
      }
      case "blackHole": {
        if (this.spotLeft <= 0) {
          this.timer -= dt;
          if (this.timer > 0) break;
          this.timer += m.everySec;
          this.placeSpot(m.distance);
          this.spotLeft = m.lifeSec;
          w.notice = "Hố đen mở ra!";
          break;
        }
        this.spotLeft -= dt;
        const dx = this.spotX - w.px;
        const dy = this.spotY - w.py;
        const d = Math.hypot(dx, dy);
        if (d < m.radius && d > 1) {
          const s = Math.min(d, m.pull * (1 - d / m.radius) * dt) / d;
          if (w.obstacles.resolve(w.px + dx * s, w.py + dy * s, w.playerRadius)) {
            w.px = w.obstacles.x;
            w.py = w.obstacles.y;
          }
        }
        if (d < m.core) w.drainHp(w.maxHp * m.dps * dt);
        const crush = this.crushNow(dt);
        w.eachMonster((i, x, y, r) => {
          const mx = this.spotX - x;
          const my = this.spotY - y;
          const md = Math.hypot(mx, my);
          if (md > m.radius) return;
          if (md > 1 && !w.isBoss(i)) {
            const s = Math.min(md, m.monsterPull * (1 - md / m.radius) * dt) / md;
            w.mx[i] = x + mx * s;
            w.my[i] = y + my * s;
          }
          if (crush && md < m.core + r) w.chipMonster(i, m.monsterDps * CRUSH_SEC);
        });
        break;
      }
      case "sunWheel": {
        if (this.spotLeft <= 0) {
          this.timer -= dt;
          if (this.timer > 0) break;
          this.timer += m.everySec;
          this.placeSpot(m.distance);
          this.spotLeft = m.warnSec + m.lifeSec;
          this.wheelDir = this.rng.chance(0.5) ? 1 : -1;
          // Người chơi ở giữa hai tia lúc trụ mọc lên.
          this.wheelAngle =
            Math.atan2(w.py - this.spotY, w.px - this.spotX) + Math.PI / Math.max(1, m.arms);
          w.notice = "Trụ quang mọc lên!";
          break;
        }
        this.spotLeft -= dt;
        if (this.spotLeft > m.lifeSec) break;
        this.wheelAngle += this.wheelDir * m.spin * dt;
        const half = m.width / 2;
        if (w.invuln <= 0 && this.beamGap(w.px, w.py) < half) w.hurtPlayer(this.damage(m.damage));
        if (this.crushNow(dt))
          w.eachMonster((i, x, y, r) => {
            if (this.beamGap(x, y) < half + r) w.chipMonster(i, m.monsterDps * CRUSH_SEC);
          });
        break;
      }
      case "gears": {
        if (this.gearWarn > 0) {
          this.gearWarn -= dt;
          break;
        }
        let rolling = false;
        const crush = this.crushNow(dt);
        for (let k = 0; k < this.poolCount; k++) {
          const life = this.poolLife[k] ?? 0;
          if (life <= 0) continue;
          rolling = true;
          this.poolLife[k] = life - dt;
          this.poolX[k] = (this.poolX[k] ?? 0) + Math.cos(this.gearAngle[k] ?? 0) * m.speed * dt;
          this.poolY[k] = (this.poolY[k] ?? 0) + Math.sin(this.gearAngle[k] ?? 0) * m.speed * dt;
          if (w.invuln <= 0 && this.gearGap(k, w.px, w.py) < m.radius)
            w.hurtPlayer(this.damage(m.damage));
          if (crush)
            w.eachMonster((i, x, y, r) => {
              if (this.gearGap(k, x, y) < m.radius + r) w.chipMonster(i, m.monsterDps * CRUSH_SEC);
            });
        }
        this.timer -= dt;
        if (this.timer > 0 || rolling) break;
        this.timer = m.everySec;
        this.gearWarn = m.delay;
        for (let k = 0; k < this.poolCount; k++) {
          // Bánh đầu nhắm ngay chỗ đứng, các bánh sau lăn quanh đó.
          const a = this.rng.float(0, TAU);
          const t = this.rng.float(0, TAU);
          const d = k === 0 ? 0 : this.rng.float(70, GEAR_SPREAD);
          this.gearAngle[k] = a;
          this.poolX[k] = w.px + Math.cos(t) * d - (Math.cos(a) * m.length) / 2;
          this.poolY[k] = w.py + Math.sin(t) * d - (Math.sin(a) * m.length) / 2;
          this.poolLife[k] = m.length / m.speed;
        }
        break;
      }
      case "breath": {
        this.air = Math.max(0, this.air - dt);
        for (let k = 0; k < this.poolCount; k++) {
          const life = (this.poolLife[k] ?? 0) - dt;
          this.poolLife[k] = life;
          if (life <= 0) {
            this.placeAround(this.poolX, this.poolY, this.poolLife, k, m.bubbleLifeSec, 150, 320);
            w.obstacles.resolve(this.poolX[k] ?? 0, this.poolY[k] ?? 0, w.playerRadius);
            this.poolX[k] = w.obstacles.x;
            this.poolY[k] = w.obstacles.y;
            continue;
          }
          const r = m.bubbleRadius + w.playerRadius;
          if (Math.hypot(w.px - (this.poolX[k] ?? 0), w.py - (this.poolY[k] ?? 0)) > r) continue;
          this.poolLife[k] = 0;
          this.air = Math.min(m.maxSec, this.air + m.refillSec);
          w.fx.push(this.fxBubbles, w.px, w.py, 50);
          w.eachMonster((i, x, y) => {
            if (Math.hypot(x - w.px, y - w.py) < m.stunRadius) w.stunMonster(i, m.stunSec);
          });
        }
        if (this.air <= 0) w.drainHp(w.maxHp * m.dps * dt);
        break;
      }
      case "seasons": {
        const now = Math.floor(w.t / m.seasonSec) % SEASON_NOTICE.length;
        if (now !== this.season) {
          this.season = now;
          w.notice = SEASON_NOTICE[now] ?? null;
        }
        if (now !== Season.Spring) break;
        w.hp = Math.min(w.maxHp, w.hp + w.maxHp * m.playerHeal * dt);
        if (this.crushNow(dt))
          w.eachMonster((i) => {
            if (!w.isBoss(i)) w.healMonster(i, m.monsterHeal * CRUSH_SEC);
          });
        break;
      }
      case "gates": {
        if (this.hasteLeft > 0) this.hasteLeft -= dt;
        if (this.mightLeft > 0) this.mightLeft -= dt;
        if (this.strikesLeft > 0) {
          this.strikeTimer -= dt;
          if (this.strikeTimer <= 0) {
            this.strikeTimer += m.rockGapSec;
            this.strikesLeft--;
            const hit = this.damage(m.rockDamage);
            w.encounters.telegraph(w.px, w.py, m.rockRadius, m.rockDelay, hit, false, null, 0.5);
          }
        }
        if (this.spotLeft <= 0) {
          this.timer -= dt;
          if (this.timer > 0) break;
          this.timer += m.everySec;
          const turn = this.rng.float(0, TAU);
          for (let k = 0; k < GATES; k++) {
            const a = turn + (k / GATES) * TAU;
            const [x, y] = [w.px + Math.cos(a) * m.distance, w.py + Math.sin(a) * m.distance];
            w.obstacles.resolve(x, y, w.playerRadius);
            this.poolX[k] = w.obstacles.x;
            this.poolY[k] = w.obstacles.y;
          }
          this.spotLeft = m.staySec;
          w.notice = "Thiên Môn mở: chọn Sinh, Thương hay Tử!";
          break;
        }
        this.spotLeft -= dt;
        const r = m.radius + w.playerRadius;
        for (let k = 0; k < GATES; k++)
          if (Math.hypot(w.px - (this.poolX[k] ?? 0), w.py - (this.poolY[k] ?? 0)) < r) {
            this.spotLeft = 0;
            this.enterGate(k);
            return;
          }
        if (this.spotLeft > 0) break;
        this.strikesLeft = m.rocks;
        this.strikeTimer = 0;
        w.notice = "Thiên Môn sập, đá trời giáng xuống!";
        break;
      }
      case "ice":
      case "reviveOnce":
        break;
    }
  }

  /** Bước vào một trong ba cổng trời. */
  private enterGate(gate: number): void {
    const m = this.mech;
    if (m?.kind !== "gates") return;
    const w = this.w;
    if (gate === Gate.Life) {
      w.hp = Math.min(w.maxHp, w.hp + w.maxHp * m.heal);
      this.hasteLeft = m.hasteSec;
      w.fx.push(this.fxLife, w.px, w.py, 60);
      w.notice = `Sinh môn: hồi máu, yêu thú nhanh hơn ${m.hasteSec} giây`;
    } else if (gate === Gate.Wound) {
      this.mightLeft = m.mightSec;
      w.notice = `Thương môn: đánh và trúng đòn đều đau hơn ${m.mightSec} giây`;
    } else {
      // Tính theo máu đang có nên không tự giết người chơi.
      w.hp -= w.hp * m.hpCost;
      w.fx.push(this.fxSweep, w.px, w.py, m.sweepRadius / 2);
      w.eachMonster((i, x, y) => {
        if (Math.hypot(x - w.px, y - w.py) < m.sweepRadius) w.chipMonster(i, m.sweepHpFraction);
      });
      w.notice = "Tử môn: đổi máu, quét sạch yêu thú gần";
    }
  }

  /** Nghiền yêu thú theo nhịp, để chúng chớp trắng theo nhịp chứ không trắng xóa suốt. */
  private crushNow(dt: number): boolean {
    this.crushIn -= dt;
    if (this.crushIn > 0) return false;
    this.crushIn += CRUSH_SEC;
    return true;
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
    const x = this.w.px + Math.cos(a) * d;
    const y = this.w.py + Math.sin(a) * d;
    // Trong phòng tháp thì kéo vào trong tường.
    const keep = Math.min(1, (this.w.obstacles.room - ROOM_MARGIN) / Math.max(1, Math.hypot(x, y)));
    xs[k] = x * keep;
    ys[k] = y * keep;
    // Lệch tuổi để các vũng không cùng dời một lúc.
    lives[k] = life * this.rng.float(0.6, 1);
  }
}
