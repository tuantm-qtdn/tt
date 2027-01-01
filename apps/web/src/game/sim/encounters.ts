import {
  type Boss,
  type BossAttack,
  bossBarAt,
  bossElements,
  combatElement,
  elementInfo,
  endlessBossElements,
  type CombatElement,
  type EliteTrait,
  endlessBossesBy,
  endlessPower,
  type Monster,
  type Rng,
  type TowerFloor,
  type Zone,
} from "@tt/shared";
import { BossMoves, type BossSpecial } from "./boss-moves.ts";
import type { World } from "./world.ts";

export const ITEM_CAPACITY = 32;
export const TELEGRAPH_CAPACITY = 24;
const PICKUP_RADIUS = 20;
const SHRINE_TOUCH = 24;
const SHRINE_TIMEOUT_SEC = 45;
const TAU = Math.PI * 2;

/** Vật phẩm trên đất (mục 1.8). */
export const Item = { None: 0, Heal: 1, Magnet: 2, Bomb: 3, Chest: 4, BossChest: 5 } as const;

/** Bit thuộc tính tinh anh, lưu trong World.mtraits. */
export const TRAIT_BIT: Readonly<Record<EliteTrait, number>> = {
  fast: 1,
  shield: 2,
  split: 4,
  explode: 8,
};

const traitBits = (traits: readonly EliteTrait[]): number =>
  traits.reduce((bits, t) => bits | TRAIT_BIT[t], 0);

/** Giới của sấm sét: đòn thường của boss là lôi kiếp chứ không phải kiếm quang. */
const THUNDER_ZONES: ReadonlySet<string> = new Set(["loi-vuc", "thien-kiep-dai"]);
/** Hình đòn đập và nổ thường của boss ở giới này. */
export const slamFx = (zone: Zone): string =>
  `boss-dap-${THUNDER_ZONES.has(zone.id) ? "loi" : combatElement(zone)}`;

export type ShrineKind = "kill" | "stand" | "noHit";
export const SHRINE_LABEL: Readonly<Record<ShrineKind, string>> = {
  kill: "Diệt yêu thú",
  stand: "Đứng trong vòng",
  noHit: "Không trúng đòn",
};

/**
 * Tinh anh, boss, vùng báo trước, vật phẩm trên đất và linh đàn (T09).
 * Đi chung bước cố định với World và dùng RNG nhánh riêng của World.
 */
export class Encounters {
  // Vật phẩm
  readonly ix = new Float32Array(ITEM_CAPACITY);
  readonly iy = new Float32Array(ITEM_CAPACITY);
  readonly itype = new Uint8Array(ITEM_CAPACITY);

  // Vùng báo trước (đòn boss, tinh anh nổ)
  readonly tx = new Float32Array(TELEGRAPH_CAPACITY);
  readonly ty = new Float32Array(TELEGRAPH_CAPACITY);
  readonly tr = new Float32Array(TELEGRAPH_CAPACITY);
  readonly tleft = new Float32Array(TELEGRAPH_CAPACITY);
  readonly tmax = new Float32Array(TELEGRAPH_CAPACITY);
  private readonly tdmg = new Float32Array(TELEGRAPH_CAPACITY);
  /** Bám theo boss (sóng quanh boss) hay cố định. */
  private readonly tfollow = new Uint8Array(TELEGRAPH_CAPACITY);
  /** Phần máu tối đa yêu thú thường mất khi trúng (sét Lôi Vực, lôi kiếp); 0 là chỉ trúng người chơi. */
  private readonly tmfrac = new Float32Array(TELEGRAPH_CAPACITY);
  /** Hiệu ứng khi nổ (chỉ số FX_MANIFEST); -1 là mặc định fire-burst. */
  readonly tfx = new Int16Array(TELEGRAPH_CAPACITY);

  private eliteNext = 0;
  bossIndex = -1;
  bossSpawned = false;
  bossMaxHp = 1;
  bossPhase = 0;
  /** Các hệ của boss đang đánh, mỗi hệ một thanh máu, và thanh đang đánh. */
  bossElements: readonly CombatElement[] = [];
  bossBar = 0;
  private readonly telement: (CombatElement | null)[] = Array.from(
    { length: TELEGRAPH_CAPACITY },
    () => null,
  );
  private bossCd = 2;
  /** Boss tinh anh của tháp: đòn mạnh hơn, dồn hơn. */
  bossElite = false;
  private bossDamage = 1;
  /** Máu nhân thêm cho yêu thú boss gọi ra (Vô tận). */
  private minionHp = 1;
  /** Boss Vô tận chưa tới mốc boss của giới: yếu hơn, hạ được tính như tinh anh. */
  bossPhantom = false;
  /** Lượt boss Vô tận gần nhất đã xét. */
  private endlessTurn = 0;
  private bossCooldown = 1;
  /** Đòn riêng của boss, xen kẽ với đòn chung từ pha 2. */
  readonly moves: BossMoves;
  private specialNext = true;

  // Linh đàn
  shrineState: "none" | "idle" | "active" = "none";
  shrineKind: ShrineKind = "kill";
  shrineX = 0;
  shrineY = 0;
  shrineTimer = 0;
  shrineProgress = 0;
  shrineGoal = 1;
  private shrineKillsAtStart = 0;
  private shrineHitsAtStart = 0;
  private nextShrineAt: number;
  bonusChests = 0;
  /** Kết quả linh đàn gần nhất, để HUD báo. */
  lastShrineResult: string | null = null;

  buffMight = 0;
  buffLeft = 0;

  constructor(
    private readonly w: World,
    bossRng: Rng,
  ) {
    this.moves = new BossMoves(w, bossRng);
    this.nextShrineAt = w.data.runRules.shrines.firstAtSec;
  }

  /** Boss của giới đang đánh; tháp đổi giới giữa trận. */
  private get boss(): Boss | undefined {
    return this.w.data.bosses.find((b) => b.id === this.w.zone.boss.id);
  }

  get special(): BossSpecial | undefined {
    return this.boss?.special;
  }

  /** Sát thương chuẩn của đòn riêng, đã nhân sức boss tháp. */
  get specialDamage(): number {
    return (this.boss?.special.damage ?? 0) * this.bossDamage;
  }

  /** Yêu thú thường boss hay gọi, dùng làm mầm cây. */
  get minion(): Monster | undefined {
    const a = this.boss?.phases[0]?.attacks.find((x) => x.kind === "summon");
    return this.w.monsterTypes.find((m) => a?.kind === "summon" && m.id === a.monster);
  }

  update(dt: number): void {
    const w = this.w;
    this.spawnElites();
    if (w.rules.endless) this.spawnEndlessBoss();
    else if (w.timeUp && !this.bossSpawned && !w.floor) this.spawnBoss();
    this.updateBoss(dt);
    this.moves.update(dt);
    this.updateTelegraphs(dt);
    this.updateItems();
    this.updateShrine(dt);
    if (this.buffLeft > 0) {
      this.buffLeft -= dt;
      if (this.buffLeft <= 0) {
        this.buffMight = 0;
        w.refreshStats();
      }
    }
  }

  private spawnElites(): void {
    const w = this.w;
    const list = w.zone.elites;
    while (this.eliteNext < list.length && (list[this.eliteNext]?.atSec ?? Infinity) <= w.clock) {
      const e = list[this.eliteNext++];
      const m = e ? w.monsterTypes.find((x) => x.id === e.id) : undefined;
      if (!e || !m) continue;
      const bits = traitBits(e.traits);
      for (let k = 0; k < e.count; k++) {
        const a = w.rngMisc.float(0, TAU);
        const i = w.addMonster(
          m,
          w.px + Math.cos(a) * w.spawnRadius,
          w.py + Math.sin(a) * w.spawnRadius,
          e.hpScale,
          e.dmgScale,
        );
        if (i >= 0) this.applyTraits(i, bits);
      }
    }
  }

  applyTraits(i: number, bits: number): void {
    const w = this.w;
    const t = w.data.runRules.eliteTraits;
    w.mtraits[i] = bits;
    w.mspeed[i] = bits & TRAIT_BIT.fast ? t.fastSpeed : 1;
    w.mshield[i] = bits & TRAIT_BIT.shield ? (w.mhp[i] ?? 0) * t.shieldFraction : 0;
  }

  /** Boss (nếu có) và tinh anh của một tầng tháp. */
  spawnFloorBoss(f: TowerFloor): void {
    const w = this.w;
    const b = f.boss;
    if (b) {
      this.bossElite = b.elite;
      this.bossDamage = b.damageMult;
      this.bossCooldown = b.cooldownMult;
      this.bossPhase = 0;
      this.spawnBoss(b.hpMult);
      if (this.bossIndex >= 0) {
        w.mdmg[this.bossIndex] = b.damageMult;
        this.applyTraits(this.bossIndex, traitBits(b.traits));
      }
    }
    for (const g of f.guards) {
      const m = w.monsterTypes.find((x) => x.id === g.id);
      if (!m) continue;
      const [x, y] = w.wallPoint(w.rngMisc);
      const i = w.addMonster(m, x, y, g.hpMult, g.damageMult);
      if (i >= 0) this.applyTraits(i, traitBits(g.traits));
    }
  }

  /** Tới lượt mà boss trước còn sống thì bỏ lượt đó, không ra hai boss cùng lúc. */
  private spawnEndlessBoss(): void {
    const w = this.w;
    const turn = endlessBossesBy(w.clock);
    if (turn <= this.endlessTurn) return;
    this.endlessTurn = turn;
    if (this.bossIndex >= 0) return;
    const power = endlessPower(w.zone, w.clock);
    this.bossPhantom = w.clock < w.zone.boss.atSec;
    this.bossDamage = power.damage;
    this.minionHp = power.hp;
    this.spawnBoss(power.hp);
    if (this.bossIndex >= 0) w.mdmg[this.bossIndex] = power.damage;
    w.notice = this.bossPhantom ? "Phân thân boss xuất hiện!" : "Boss xuất hiện!";
  }

  private spawnBoss(hpScale = 1): void {
    const w = this.w;
    this.bossSpawned = true;
    const m = w.monsterTypes.find((x) => x.id === w.zone.boss.id);
    if (!m) return;
    const a = w.rngMisc.float(0, TAU);
    this.bossIndex = w.addMonster(m, w.px + Math.cos(a) * 180, w.py + Math.sin(a) * 180, hpScale);
    this.bossMaxHp = m.hp * hpScale * w.rules.hpMult;
    this.bossCd = 2;
    this.bossPhase = 0;
    this.bossElements = w.rules.endless
      ? endlessBossElements(w.zone, this.endlessTurn)
      : bossElements(w.zone, w.rules.bossExtraElements);
    this.bossBar = 0;
    this.specialNext = true;
    this.moves.reset();
    w.fx.push(
      w.fxIndex("poof"),
      w.mx[this.bossIndex] ?? 0,
      w.my[this.bossIndex] ?? 0,
      m.radius * 2,
    );
  }

  /** Hệ của boss lúc này: hệ của thanh máu đang đánh. */
  get bossElement(): CombatElement {
    return this.bossElements[this.bossBar] ?? combatElement(this.w.zone);
  }

  private updateBoss(dt: number): void {
    const w = this.w;
    const b = this.bossIndex;
    if (b < 0 || !w.malive[b] || !this.boss) return;
    const ratio = (w.mhp[b] ?? 0) / this.bossMaxHp;
    // Boss hồi máu thì không quay về hệ cũ.
    const bar = Math.max(this.bossBar, bossBarAt(ratio, this.bossElements.length));
    const turned = bar !== this.bossBar;
    this.bossBar = bar;
    let phase = 0;
    this.boss.phases.forEach((ph, k) => {
      if (ratio <= ph.hpBelow) phase = k;
    });
    const ph = this.boss.phases[phase];
    if (!ph) return;
    if (phase !== this.bossPhase) {
      this.bossPhase = phase;
      w.notice = `Boss sang pha ${phase + 1}`;
      this.specialNext = true;
    }
    if (turned) w.notice = `Boss đổi sang hệ ${elementInfo(this.bossElement)?.name ?? ""}!`;
    w.mspeed[b] = this.moves.bossFree ? ph.speedScale : 0;
    this.bossCd -= dt;
    if (this.bossCd > 0) return;
    this.bossCd = ph.cooldown * this.bossCooldown * w.rules.bossCooldownMult;
    let busy = this.specialNext ? this.moves.use(phase) : 0;
    this.specialNext = !this.specialNext;
    if (busy === 0) busy = w.eliteMoves.bossCharge(b);
    if (busy > 0) {
      this.bossCd = Math.max(this.bossCd, busy);
      return;
    }
    this.bossAttack(w.rngMisc.pick(ph.attacks));
  }

  private bossAttack(a: BossAttack): void {
    const w = this.w;
    const fx = w.fxIndex(slamFx(w.zone));
    const b = this.bossIndex;
    const bx = w.mx[b] ?? 0;
    const by = w.my[b] ?? 0;
    if (a.kind === "slam") {
      for (let k = 0; k < a.count; k++) {
        const ang = w.rngMisc.float(0, TAU);
        const off = k === 0 ? 0 : a.spread;
        this.telegraph(
          w.px + Math.cos(ang) * off,
          w.py + Math.sin(ang) * off,
          a.radius,
          a.delay,
          a.damage * this.bossDamage,
          false,
          this.bossElement,
          0,
          fx,
        );
      }
    } else if (a.kind === "nova") {
      this.telegraph(
        bx,
        by,
        a.radius,
        a.delay,
        a.damage * this.bossDamage,
        true,
        this.bossElement,
        0,
        fx,
      );
    } else {
      const m = w.monsterTypes.find((x) => x.id === a.monster);
      if (!m) return;
      for (let k = 0; k < a.count; k++) {
        const ang = (k / a.count) * TAU;
        const i = w.addMonster(
          m,
          bx + Math.cos(ang) * 60,
          by + Math.sin(ang) * 60,
          this.minionHp,
          w.rules.endless ? this.bossDamage : 1,
        );
        if (i >= 0) w.mminion[i] = 1;
      }
    }
  }

  telegraph(
    x: number,
    y: number,
    r: number,
    delay: number,
    dmg: number,
    follow: boolean,
    /** Hệ của yêu thú ra đòn; null là cơ chế giới, không tính khắc chế. */
    element: CombatElement | null,
    monsterFraction = 0,
    fx = -1,
  ): void {
    for (let k = 0; k < TELEGRAPH_CAPACITY; k++) {
      if ((this.tleft[k] ?? 0) > 0) continue;
      this.tx[k] = x;
      this.ty[k] = y;
      this.tr[k] = r;
      this.tleft[k] = delay;
      this.tmax[k] = delay;
      this.tdmg[k] = dmg;
      this.tfollow[k] = follow ? 1 : 0;
      this.telement[k] = element;
      this.tmfrac[k] = monsterFraction;
      this.tfx[k] = fx;
      return;
    }
  }

  private updateTelegraphs(dt: number): void {
    const w = this.w;
    for (let k = 0; k < TELEGRAPH_CAPACITY; k++) {
      const left = this.tleft[k] ?? 0;
      if (left <= 0) continue;
      if (this.tfollow[k] && this.bossIndex >= 0 && w.malive[this.bossIndex]) {
        this.tx[k] = w.mx[this.bossIndex] ?? 0;
        this.ty[k] = w.my[this.bossIndex] ?? 0;
      }
      const next = left - dt;
      this.tleft[k] = next;
      if (next > 0) continue;
      const x = this.tx[k] ?? 0;
      const y = this.ty[k] ?? 0;
      const r = this.tr[k] ?? 0;
      const fx = this.tfx[k] ?? -1;
      w.fx.push(fx >= 0 ? fx : w.fxIndex("fire-burst"), x, y, r);
      const dx = w.px - x;
      const dy = w.py - y;
      if (dx * dx + dy * dy <= r * r) w.hurtPlayer(this.tdmg[k] ?? 0, true, this.telement[k]);
      const frac = this.tmfrac[k] ?? 0;
      if (frac > 0) w.blastMonsters(x, y, r, frac);
    }
  }

  /** Gọi khi một yêu thú chết, trước khi ô được giải phóng. */
  onKill(i: number): void {
    const w = this.w;
    const m = w.monsterTypes[w.mtype[i] ?? 0];
    if (!m) return;
    const x = w.mx[i] ?? 0;
    const y = w.my[i] ?? 0;
    if (this.moves.onKill(i) || this.moves.isFake(i)) return;
    if (m.tier === "boss") {
      // Ô của boss sẽ được dùng lại cho yêu thú khác, nên không giữ chỉ số nữa.
      this.bossIndex = -1;
      this.moves.clear();
      if (w.floor?.boss && !w.floor.boss.elite) {
        w.elitesKilled++;
        this.dropItem(Item.Chest, x, y);
        w.notice = "Phân thân boss đã tan!";
        return;
      }
      // Vô tận có nhiều boss nhưng thưởng boss chỉ tính một lần mỗi trận.
      if (w.rules.endless && (this.bossPhantom || w.bossKilled)) {
        w.elitesKilled++;
        this.dropItem(Item.Chest, x, y);
        w.notice = this.bossPhantom ? "Phân thân boss đã tan!" : "Đã hạ boss!";
        return;
      }
      w.bossKilled = true;
      // Chế độ khác thì World mở rương này và kết thúc trận ngay cuối bước.
      if (w.rules.endless) this.dropItem(Item.BossChest, x, y);
      w.notice = "Đã hạ boss!";
      return;
    }
    if (m.tier === "elite" && !w.mminion[i]) {
      this.dropItem(Item.Chest, x, y);
      const bits = w.mtraits[i] ?? 0;
      const t = w.data.runRules.eliteTraits;
      if (bits & TRAIT_BIT.explode)
        this.telegraph(
          x,
          y,
          t.explodeRadius,
          t.explodeDelay,
          m.damage * t.explodeDamage,
          false,
          combatElement(m),
        );
      if (bits & TRAIT_BIT.split) {
        for (let k = 0; k < t.splitCount; k++) {
          const a = (k / t.splitCount) * TAU;
          const j = w.addMonster(m, x + Math.cos(a) * 20, y + Math.sin(a) * 20, t.splitHpFraction);
          // Phân thân không thả rương, không tách tiếp, không tính là tinh anh.
          if (j >= 0) w.mminion[j] = 1;
        }
      }
      return;
    }
    if (m.tier === "normal" && !w.mminion[i]) {
      const d = w.data.runRules.drops;
      const r = w.rngMisc.next();
      if (r < d.heal) this.dropItem(Item.Heal, x, y);
      else if (r < d.heal + d.magnet) this.dropItem(Item.Magnet, x, y);
      else if (r < d.heal + d.magnet + d.bomb) this.dropItem(Item.Bomb, x, y);
    }
  }

  private dropItem(type: number, x: number, y: number): void {
    const w = this.w;
    // Đất đã đầy vật phẩm: rương thay chỗ một món thường.
    const chest = type === Item.Chest || type === Item.BossChest;
    let slot = this.itype.indexOf(Item.None);
    if (slot < 0 && chest) slot = this.itype.findIndex((t) => t < Item.Chest);
    if (slot < 0 && type === Item.BossChest) slot = this.itype.indexOf(Item.Chest);
    if (slot >= 0) {
      const k = slot;
      this.itype[k] = type;
      // Đẩy khỏi vật cản để lúc nào cũng nhặt được.
      w.obstacles.resolve(x, y, w.playerRadius);
      this.ix[k] = w.obstacles.x;
      this.iy[k] = w.obstacles.y;
      return;
    }
  }

  /** Mở hết rương tinh anh còn trên đất, dùng khi trận vừa thắng. */
  openAllChests(): void {
    for (let k = 0; k < ITEM_CAPACITY; k++) {
      if (this.itype[k] !== Item.Chest) continue;
      this.itype[k] = Item.None;
      this.w.collectChest(false);
    }
  }

  /** Qua tầng tháp: vòng báo trước còn treo tắt hết. */
  clearTelegraphs(): void {
    this.tleft.fill(0);
  }

  /** Sang phòng tháp mới: đồ còn trên đất ở lại phòng cũ. */
  clearGround(): void {
    this.clearTelegraphs();
    this.itype.fill(Item.None);
  }

  private updateItems(): void {
    const w = this.w;
    const r = w.playerRadius + PICKUP_RADIUS;
    for (let k = 0; k < ITEM_CAPACITY; k++) {
      const type = this.itype[k] ?? Item.None;
      if (type === Item.None) continue;
      const dx = w.px - (this.ix[k] ?? 0);
      const dy = w.py - (this.iy[k] ?? 0);
      if (dx * dx + dy * dy > r * r) continue;
      // Ma tu không nhặt được đan hồi máu: đan nằm lại trên đất.
      if (type === Item.Heal && w.healPickupMult === 0) continue;
      this.itype[k] = Item.None;
      this.pickup(type);
    }
  }

  private pickup(type: number): void {
    const w = this.w;
    const d = w.data.runRules.drops;
    if (type === Item.Heal) {
      w.hp = Math.min(w.maxHp, w.hp + w.maxHp * d.healFraction * w.healPickupMult);
      w.healsPicked++;
      w.fx.push(w.fxIndex("potion"), w.px, w.py, 20);
    } else if (type === Item.Magnet) {
      w.magnetizeNear();
    } else if (type === Item.Bomb) {
      w.fx.push(w.fxIndex("fire-burst"), w.px, w.py, d.bombRadius / 2);
      w.killWithin(d.bombRadius, true);
    } else {
      w.collectChest(type === Item.BossChest);
    }
  }

  private updateShrine(dt: number): void {
    const w = this.w;
    const s = w.data.runRules.shrines;
    // Tầng tháp ít yêu thú nên không có linh đàn.
    if (w.floor) return;
    if (this.shrineState === "none") {
      if (w.clock < this.nextShrineAt || w.timeUp) return;
      const a = w.rngMisc.float(0, TAU);
      w.obstacles.resolve(
        w.px + Math.cos(a) * s.distance,
        w.py + Math.sin(a) * s.distance,
        w.playerRadius,
      );
      this.shrineX = w.obstacles.x;
      this.shrineY = w.obstacles.y;
      this.shrineKind = w.rngMisc.pick<ShrineKind>(["kill", "stand", "noHit"]);
      this.shrineState = "idle";
      return;
    }
    const dx = w.px - this.shrineX;
    const dy = w.py - this.shrineY;
    const d2 = dx * dx + dy * dy;
    if (this.shrineState === "idle") {
      if (d2 > SHRINE_TOUCH * SHRINE_TOUCH) return;
      this.shrineState = "active";
      this.shrineTimer = 0;
      this.shrineProgress = 0;
      this.shrineKillsAtStart = w.kills;
      this.shrineHitsAtStart = w.hitsTaken;
      this.shrineGoal =
        this.shrineKind === "kill"
          ? s.killCount
          : this.shrineKind === "stand"
            ? s.standSec
            : s.noHitSec;
      return;
    }
    this.shrineTimer += dt;
    let failed: boolean;
    if (this.shrineKind === "kill") {
      this.shrineProgress = w.kills - this.shrineKillsAtStart;
      failed = this.shrineTimer > s.killWithinSec;
    } else if (this.shrineKind === "stand") {
      if (d2 <= s.standRadius * s.standRadius) this.shrineProgress += dt;
      failed = this.shrineTimer > SHRINE_TIMEOUT_SEC;
    } else {
      this.shrineProgress = this.shrineTimer;
      failed = w.hitsTaken > this.shrineHitsAtStart;
    }
    if (this.shrineProgress >= this.shrineGoal) this.finishShrine(true);
    else if (failed) this.finishShrine(false);
  }

  private finishShrine(won: boolean): void {
    const w = this.w;
    const s = w.data.runRules.shrines;
    this.shrineState = "none";
    this.nextShrineAt = w.clock + s.everySec * w.dao.shrineWait;
    if (!won) {
      this.lastShrineResult = "Linh đàn: thất bại";
      w.notice = this.lastShrineResult;
      return;
    }
    w.fx.push(w.fxIndex("level-up"), this.shrineX, this.shrineY, 40);
    const canChest = this.bonusChests < w.data.runRules.maxBonusChests;
    const roll = w.rngMisc.int(0, canChest ? 2 : 1);
    if (roll === 0) {
      w.hp = w.maxHp;
      this.lastShrineResult = "Linh đàn: hồi đầy sinh lực";
    } else if (roll === 1) {
      this.buffMight = s.buffMight;
      this.buffLeft = s.buffSec;
      w.refreshStats();
      this.lastShrineResult = `Linh đàn: sát thương +${s.buffMight}% trong ${s.buffSec} giây`;
    } else {
      this.bonusChests++;
      this.dropItem(Item.Chest, this.shrineX, this.shrineY);
      this.lastShrineResult = "Linh đàn: rơi rương";
    }
    w.notice = this.lastShrineResult;
  }
}
