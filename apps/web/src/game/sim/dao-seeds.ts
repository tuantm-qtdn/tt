import type { DaoSeedEffect, Monster } from "@tt/shared";
import type { World } from "./world.ts";

type Kind = DaoSeedEffect["kind"];
type Of<K extends Kind> = Extract<DaoSeedEffect, { kind: K }>;

const TAU = Math.PI * 2;
/** Vụ nổ xác chờ xử lý trong một bước; nhiều hơn thì bỏ bớt. */
const BLAST_CAPACITY = 16;

/**
 * Đạo chủng trong trận (chọn khi lên đại cảnh giới). Đòn diện rộng tính theo phần trăm máu nên có ích
 * như nhau ở mọi giới. Yêu thú chỉ bị trúng trong `update`, không bao giờ giữa lúc một đòn khác đang
 * duyệt danh sách. Không có Đạo chủng thì trận chạy y như không có lớp này.
 */
export class DaoSeeds {
  private readonly fx = new Map<Kind, DaoSeedEffect>();
  private readonly hits: Int32Array;

  private novaAt = 0;
  private stillSec = 0;
  private moveSec = 0;
  private lastX = 0;
  private lastY = 0;
  private magnetLeft = 0;
  private thunderLeft = 0;
  private frenzyLeft = 0;
  private guardLeft = 0;
  private guardCd = 0;
  private blinkCd = 0;
  private retaliateCd = 0;
  private retaliate = false;
  private reborn = false;
  private cleanSec = 0;

  private readonly blastX = new Float32Array(BLAST_CAPACITY);
  private readonly blastY = new Float32Array(BLAST_CAPACITY);
  private blasts = 0;
  /** Đang nổ xác: yêu thú chết lúc này không nổ tiếp. */
  private blasting = false;

  /** % sát thương đang được cộng; World đọc khi tính lại chỉ số. */
  might = 0;

  constructor(
    private readonly w: World,
    ids: readonly string[],
  ) {
    for (const id of ids) {
      const e = w.data.daoSeeds.find((s) => s.id === id)?.effect;
      if (e) this.fx.set(e.kind, e);
    }
    this.hits = new Int32Array(this.fx.size > 0 ? w.capacity : 0);
    this.novaAt = this.get("killNova")?.every ?? 0;
    this.magnetLeft = this.get("autoMagnet")?.everySec ?? 0;
    this.thunderLeft = this.get("thunder")?.everySec ?? 0;
  }

  private get<K extends Kind>(kind: K): Of<K> | undefined {
    return this.fx.get(kind) as Of<K> | undefined;
  }

  /** Đang miễn mọi sát thương (Hộ Đan). */
  get guarding(): boolean {
    return this.guardLeft > 0;
  }

  /** % máu của lần hồi sinh thêm; 0 là không có. */
  get rebirthPct(): number {
    return this.get("rebirth")?.hpPct ?? 0;
  }

  /** Nhân thời gian chờ linh đàn kế. */
  get shrineWait(): number {
    return this.get("shrineRush")?.waitMult ?? 1;
  }

  /** Nhân tốc độ yêu thú cách người chơi `d`. */
  monsterSpeed(d: number, boss: boolean): number {
    const e = this.get("slowAura");
    return e && !boss && d <= e.radius ? 1 - e.pct / 100 : 1;
  }

  /** Chạy một lần mỗi bước, sau khi thần thông đã đánh. (ix, iy) là hướng người chơi đang đi. */
  update(dt: number, ix: number, iy: number): void {
    if (this.fx.size === 0) return;
    const w = this.w;
    const moving = ix !== 0 || iy !== 0;
    this.stillSec = moving ? 0 : this.stillSec + dt;
    this.moveSec = moving ? this.moveSec + dt : 0;
    if (moving) {
      this.lastX = ix;
      this.lastY = iy;
    }
    this.guardLeft -= dt;
    this.guardCd -= dt;
    this.blinkCd -= dt;
    this.retaliateCd -= dt;
    this.cleanSec += dt;

    const root = this.get("rooted");
    if (root && this.stillSec >= root.afterSec)
      w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * root.regenPct * dt) / 100);

    const magnet = this.get("autoMagnet");
    if (magnet && (this.magnetLeft -= dt) <= 0) {
      this.magnetLeft += magnet.everySec;
      w.magnetizeAll();
    }

    const nova = this.get("killNova");
    if (nova && w.kills >= this.novaAt) {
      this.novaAt = w.kills + nova.every;
      this.burst(w.px, w.py, nova.radius, nova.fraction, "kiem-tran");
    }

    const trail = this.get("trail");
    if (trail && this.moveSec >= trail.everySec) {
      this.moveSec = 0;
      this.burst(w.px, w.py, trail.radius, trail.fraction, "dia-chan");
    }

    const thunder = this.get("thunder");
    if (thunder && (this.thunderLeft -= dt) <= 0) {
      this.thunderLeft += thunder.everySec;
      for (let k = 0; k < thunder.bolts; k++) {
        const i = this.randomVisible();
        if (i < 0) break;
        this.burst(
          w.mx[i] ?? 0,
          w.my[i] ?? 0,
          thunder.radius,
          thunder.fraction,
          "lightning-strike",
        );
      }
    }

    const back = this.get("retaliate");
    if (back && this.retaliate) {
      this.retaliate = false;
      this.retaliateCd = back.cooldownSec;
      this.burst(w.px, w.py, back.radius, back.fraction, "huyen-loi");
    }

    const rebirth = this.get("rebirth");
    if (rebirth && this.reborn) {
      this.reborn = false;
      this.burst(w.px, w.py, rebirth.radius, rebirth.fraction, "chan-hoa");
    }

    this.explodeCorpses();
    this.updateMight(dt);
  }

  private explodeCorpses(): void {
    const e = this.get("corpseBlast");
    if (!e || this.blasts === 0) return;
    this.blasting = true;
    for (let k = 0; k < this.blasts; k++)
      this.burst(this.blastX[k] ?? 0, this.blastY[k] ?? 0, e.radius, e.fraction, "fire-burst");
    this.blasts = 0;
    this.blasting = false;
  }

  private updateMight(dt: number): void {
    const w = this.w;
    let might = 0;
    const frenzy = this.get("eliteFrenzy");
    if (frenzy && this.frenzyLeft > 0) {
      this.frenzyLeft -= dt;
      might += frenzy.might;
    }
    const clean = this.get("flawless");
    if (clean && this.cleanSec >= clean.afterSec) might += clean.might;
    const rage = this.get("bloodRage");
    if (rage && w.hp < w.maxHp * rage.below) might += rage.might;
    if (might === this.might) return;
    this.might = might;
    w.refreshStats();
  }

  /** Yêu thú trong vòng tròn mất `fraction` máu đang có. */
  private burst(x: number, y: number, r: number, fraction: number, fx: string): void {
    const w = this.w;
    w.fx.push(w.fxIndex(fx), x, y, r);
    const n = w.queryMonsters(x, y, r + w.maxMonsterRadius, this.hits);
    for (let k = 0; k < n; k++) {
      const i = this.hits[k] ?? -1;
      if (i < 0 || !w.malive[i]) continue;
      const rr = r + w.monsterRadius(i);
      const dx = (w.mx[i] ?? 0) - x;
      const dy = (w.my[i] ?? 0) - y;
      if (dx * dx + dy * dy <= rr * rr) w.chipMonster(i, fraction);
    }
  }

  /** Một yêu thú bất kỳ trên màn hình, -1 nếu không có. */
  private randomVisible(): number {
    const w = this.w;
    if (w.alive === 0) return -1;
    let i = w.rngDao.int(0, w.capacity - 1);
    for (let k = 0; k < w.capacity; k++, i = (i + 1) % w.capacity)
      if (
        w.malive[i] &&
        Math.abs((w.mx[i] ?? 0) - w.px) <= w.viewW / 2 &&
        Math.abs((w.my[i] ?? 0) - w.py) <= w.viewH / 2
      )
        return i;
    return -1;
  }

  /** Gọi khi một yêu thú chết, trước khi ô được giải phóng. */
  onKill(m: Monster, x: number, y: number, minion: boolean): void {
    if (this.fx.size === 0 || minion) return;
    const w = this.w;
    if (m.tier === "elite") {
      const frenzy = this.get("eliteFrenzy");
      if (frenzy) this.frenzyLeft = frenzy.sec;
      const heal = this.get("eliteHeal");
      if (heal) w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * heal.healPct) / 100);
    } else if (m.tier === "normal") {
      const e = this.get("corpseBlast");
      if (!e || this.blasting || this.blasts >= BLAST_CAPACITY) return;
      if (!w.rngDao.chance(e.chance / 100)) return;
      this.blastX[this.blasts] = x;
      this.blastY[this.blasts++] = y;
    }
  }

  /** Đòn sắp trúng người chơi có bị bỏ qua không. */
  blocks(): boolean {
    if (this.guarding) return true;
    const e = this.get("blink");
    if (!e || this.blinkCd > 0) return false;
    this.blinkCd = e.everySec;
    const w = this.w;
    // Chưa đi bước nào thì dịch theo một hướng bất kỳ.
    const a =
      this.lastX !== 0 || this.lastY !== 0
        ? Math.atan2(this.lastY, this.lastX)
        : w.rngDao.float(0, TAU);
    w.teleport(w.px + Math.cos(a) * e.distance, w.py + Math.sin(a) * e.distance);
    return true;
  }

  /** Sát thương cuối của một đòn sau các Đạo chủng phòng thủ. */
  soften(damage: number, telegraphed: boolean): number {
    const root = this.get("rooted");
    if (root && this.stillSec >= root.afterSec) damage *= 1 - root.damageTakenPct / 100;
    const guard = this.get("telegraphGuard");
    if (guard && telegraphed) damage *= 1 - guard.pct / 100;
    const cap = this.get("hitCap");
    return cap ? Math.min(damage, (this.w.maxHp * cap.pct) / 100) : damage;
  }

  /** Vừa mất máu vì một đòn; gọi trước khi xét chết. */
  onHurt(): void {
    const w = this.w;
    this.cleanSec = 0;
    if (this.get("retaliate") && this.retaliateCd <= 0) this.retaliate = true;
    const e = this.get("lastStand");
    if (!e || this.guardCd > 0 || w.hp <= 0 || w.hp >= w.maxHp * e.below) return;
    this.guardLeft = e.sec;
    this.guardCd = e.cooldownSec;
    w.hp = Math.min(w.maxHp, w.hp + (w.maxHp * e.healPct) / 100);
    w.fx.push(w.fxIndex("divine-shield"), w.px, w.py, 32);
    w.notice = "Hộ Đan bảo mệnh!";
  }

  onRevive(): void {
    this.reborn = true;
  }

  /** Rương này có được mở thêm lần nữa không. */
  chestAgain(): boolean {
    const e = this.get("doubleChest");
    return e !== undefined && this.w.rngDao.chance(e.chance / 100);
  }

  /** Số lượt chọn khi vừa lên cấp `level`. */
  picksAt(level: number): number {
    const e = this.get("bonusPick");
    return e && level % e.everyLevels === 0 ? 2 : 1;
  }
}
