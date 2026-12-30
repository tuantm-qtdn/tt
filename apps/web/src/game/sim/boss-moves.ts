import { type Boss, BOSS_MOVES, type BossMoveId, combatElement, type Rng } from "@tt/shared";
import type { World } from "./world.ts";

export const SHAPE_CAPACITY = 72;
/** Chạy thử không có hình thì không ai lấy, nên có trần. */
const BLAST_CAPACITY = 64;
export const Shape = { Circle: 0, Ring: 1, Rect: 2, Cone: 3 } as const;
type ShapeKind = (typeof Shape)[keyof typeof Shape];

const TAU = Math.PI * 2;
/** Vòng bám người chơi dừng lại khi còn ngần này giây, để kịp chạy ra. */
const LOCK_SEC = 0.75;
/** Tổng máu boss hồi được nhờ đòn riêng trong một trận, để người yếu không phải đánh mãi. */
const HEAL_BUDGET = 0.15;
const EGG_SEC = 6;
const EGG_BREAK = 0.025;
const EGG_HEAL = 0.2;
const RISE_HP = 0.15;
const CLONE_SEC = 9;

/** Một vùng đòn: chờ → báo trước → nổ, rồi có thể còn lại trên đất hoặc bay đi. */
interface ShapeSpec {
  kind: ShapeKind;
  x: number;
  y: number;
  /** Bán kính; với Rect là chiều dài tính từ (x, y). */
  r: number;
  /** Nửa bề dày (Ring), nửa bề rộng (Rect) hoặc nửa góc mở (Cone). */
  half: number;
  /** Hướng của Rect, Cone; tâm khe hở của Ring; góc quỹ đạo khi có `orbit`. */
  angle: number;
  /** Nửa góc khe hở của Ring. */
  gap: number;
  wait: number;
  warn: number;
  /** Giây còn tác dụng sau khi nổ. */
  live: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  /** Tốc độ xoay khi còn tác dụng, rad mỗi giây. */
  spin: number;
  grow: number;
  /** Xoay quanh boss ở khoảng cách này. */
  orbit: number;
  follow: "none" | "boss" | "player";
  /** Hết chờ thì mới chọn chỗ: ngay dưới chân người chơi. */
  aim: boolean;
  /** Sát thương lúc nổ, và khi chạm vào lúc còn tác dụng. */
  burst: number;
  touch: number;
  /** Phần sinh lực mất mỗi giây khi đứng trong vùng. */
  drain: number;
  /** Phần máu boss hồi mỗi giây khi người chơi đứng trong vùng. */
  leech: number;
  /** Quãng đẩy lùi người chơi khi nổ. */
  push: number;
  /** Giây bị chậm khi trúng. */
  slow: number;
  /** Phần máu yêu thú thường mất khi nổ. */
  monsters: number;
  /** Đòn sinh ra vùng này, để chọn hình vẽ. */
  look: BossMoveId;
  color: number;
}

const NONE: ShapeSpec = {
  kind: Shape.Circle,
  x: 0,
  y: 0,
  r: 0,
  half: 0,
  angle: 0,
  gap: 0,
  wait: 0,
  warn: 1,
  live: 0,
  vx: 0,
  vy: 0,
  ax: 0,
  ay: 0,
  spin: 0,
  grow: 0,
  orbit: 0,
  follow: "none",
  aim: false,
  burst: 0,
  touch: 0,
  drain: 0,
  leech: 0,
  push: 0,
  slow: 0,
  monsters: 0,
  look: "re-dam",
  color: 0xf87171,
};

export interface LiveShape extends ShapeSpec {
  on: boolean;
  warnMax: number;
  liveMax: number;
  /** Đã qua lúc nổ. */
  fired: boolean;
  /** Người chơi đã dính lần chạm này (vật bay chỉ trúng một lần). */
  spent: boolean;
}

/** Tuyệt chiêu Hỗn Độn Ma Thần mượn được. Quy hồn chỉ xảy ra khi boss hết máu nên không mượn. */
const BORROWED: readonly BossMoveId[] = [
  "mam-cay",
  "xoay-doc",
  "chu-thap",
  "vong-bang",
  "quan-hon",
  "vong-mau",
  "ban-co",
  "loi-cau",
  "phan-than",
  "quat-duoi",
  "niet-ban",
  "cuu-loi",
  "loc-cat",
  "luc-duc",
  "ep-tuong",
  "hai-ba",
  "tu-quy",
  "ap-mon",
];
/** Tứ quý luân hồi mượn hình của đòn nào, theo thứ tự mùa. */
export const SEASON_MOVES = ["re-dam", "chu-thap", "la-dao", "vong-bang"] as const;

/**
 * Đòn riêng của từng boss. Chạy trong Encounters, dùng RNG nhánh "boss" nên không đổi dãy số của
 * phần còn lại trong trận. Đòn nào gây sát thương cũng có vùng báo trước.
 */
export class BossMoves {
  readonly shapes: LiveShape[] = Array.from({ length: SHAPE_CAPACITY }, () => ({
    ...NONE,
    on: false,
    warnMax: 1,
    liveMax: 0,
    fired: false,
    spent: false,
  }));
  /** Boss đang ẩn (lặn vào sương): không vẽ, không chạm, không mất máu. */
  hidden = false;
  /** Giây sương còn dày thêm. */
  dim = 0;
  /** Niết Bàn: giây còn lại để phá trứng, và phần đã phá (0 tới 1). */
  eggLeft = 0;
  eggBroken = 0;
  /** Mầm cây và phân thân giả đang sống. */
  readonly sprouts = new Set<number>();
  readonly fakes = new Set<number>();

  /** Vùng vừa nổ, chờ phần vẽ lấy đi. Mô phỏng không đọc. */
  readonly blasts: LiveShape[] = [];
  private casting: BossMoveId = "re-dam";
  private readonly queue: { at: number; run: () => void }[] = [];
  private readonly seen = new Set<BossMoveId>();
  private rooted = 0;
  private dashLeft = 0;
  private dashX = 0;
  private dashY = 0;
  private trailIn = 0;
  private trailDamage = 0;
  private slowLeft = 0;
  private pushLeft = 0;
  private pushX = 0;
  private pushY = 0;
  private healLeft = HEAL_BUDGET;
  private eggHp = 0;
  private eggUsed = false;
  private risen = false;
  private ultimateNext = true;

  constructor(
    private readonly w: World,
    private readonly rng: Rng,
  ) {}

  private get boss(): number {
    return this.w.encounters.bossIndex;
  }
  private get bx(): number {
    return this.w.mx[this.boss] ?? 0;
  }
  private get by(): number {
    return this.w.my[this.boss] ?? 0;
  }
  private get toPlayer(): number {
    return Math.atan2(this.w.py - this.by, this.w.px - this.bx);
  }

  /** Nhân tốc độ chạy của người chơi. */
  playerSpeed(): number {
    return this.slowLeft > 0 ? 0.6 : 1;
  }

  /** Boss có tự đi được không: đứng yên khi tụ đòn, khi lao thì đi theo đòn. */
  get bossFree(): boolean {
    return this.rooted <= 0 && this.dashLeft <= 0 && !this.hidden;
  }

  /** Còn vùng nào đang báo trước không, để hiện dấu chấm than. */
  get warning(): boolean {
    return this.shapes.some((s) => s.on && !s.fired && s.wait <= 0);
  }

  /** Bắt đầu một boss mới (trận boss, mỗi boss của tháp). */
  reset(): void {
    this.clear();
    this.healLeft = HEAL_BUDGET;
    this.eggUsed = false;
    this.risen = false;
    this.ultimateNext = true;
    this.seen.clear();
  }

  /** Boss chết: mọi đòn đang chờ tan theo. */
  clear(): void {
    for (const s of this.shapes) s.on = false;
    this.queue.length = 0;
    this.rooted = this.dashLeft = this.eggLeft = this.pushLeft = this.slowLeft = this.dim = 0;
    this.hidden = false;
    this.wither(this.sprouts);
    this.wither(this.fakes);
  }

  private wither(set: Set<number>): void {
    const all = [...set];
    set.clear();
    for (const i of all) if (this.w.malive[i]) this.w.killMonster(i);
  }

  /** Một yêu thú vừa chết. Trả true nếu đó là phân thân giả, không phải boss. */
  onKill(i: number): boolean {
    this.sprouts.delete(i);
    return this.fakes.delete(i);
  }

  /** Phân thân giả, kể cả lúc vừa tan. */
  isFake(i: number): boolean {
    return this.w.isBoss(i) && this.w.mminion[i] === 1;
  }

  /** Quy hồn: boss hết máu lần đầu thì đứng dậy. */
  rises(i: number): boolean {
    const w = this.w;
    const enc = w.encounters;
    if (i !== this.boss || this.risen || enc.special?.ultimate !== "quy-hoi") return false;
    this.risen = true;
    w.mhp[i] = enc.bossMaxHp * RISE_HP;
    this.rooted = 1.5;
    this.casting = "quy-hoi";
    this.announce("quy-hoi", true);
    this.nova(150, 1.5, enc.specialDamage * 1.1, 0xc4b5fd);
    return true;
  }

  /** Ra đòn riêng của pha hiện tại; trả số giây boss bận, 0 là không có đòn. */
  use(phase: number): number {
    const sp = this.w.encounters.special;
    if (!sp || phase < 1) return 0;
    let id: BossMoveId = sp.move;
    if (phase >= 2) {
      if (this.ultimateNext && sp.ultimate !== "quy-hoi") id = sp.ultimate;
      this.ultimateNext = !this.ultimateNext;
    }
    if (id === "muon-chieu") {
      this.announce(id, true);
      id = this.rng.pick(BORROWED);
      if (id === "niet-ban" && this.eggUsed) id = "cuu-loi";
      return this.cast(id, this.w.encounters.specialDamage);
    }
    if (id === "niet-ban" && this.eggUsed) id = sp.move;
    this.announce(id, id === sp.ultimate);
    return this.cast(id, this.w.encounters.specialDamage);
  }

  private announce(id: BossMoveId, always: boolean): void {
    if (!always && this.seen.has(id)) return;
    this.seen.add(id);
    this.w.notice = `${BOSS_MOVES[id].name}: ${BOSS_MOVES[id].hint}`;
  }

  private add(spec: Partial<ShapeSpec>): void {
    const s = this.shapes.find((x) => !x.on);
    if (!s) return;
    Object.assign(s, NONE, { look: this.casting }, spec);
    s.on = true;
    s.warnMax = s.warn;
    s.liveMax = s.live;
    s.fired = s.spent = false;
  }

  private after(sec: number, run: () => void): void {
    const look = this.casting;
    this.queue.push({
      at: this.w.t + sec,
      run: () => {
        this.casting = look;
        run();
      },
    });
  }

  private nova(r: number, warn: number, burst: number, color: number): void {
    this.add({ x: this.bx, y: this.by, r, warn, burst, follow: "boss", color });
  }

  private dash(x: number, y: number, sec: number, trail = 0): void {
    this.dashLeft = sec;
    this.dashX = (x - this.bx) / sec;
    this.dashY = (y - this.by) / sec;
    this.trailDamage = trail;
    this.trailIn = 0;
  }

  private moveBoss(x: number, y: number): void {
    const b = this.boss;
    this.w.mx[b] = x;
    this.w.my[b] = y;
  }

  private healBoss(fraction: number): void {
    const give = Math.min(this.healLeft, fraction);
    this.healLeft -= give;
    this.restore(give);
  }

  private restore(fraction: number): void {
    const { w, boss } = this;
    const max = w.encounters.bossMaxHp;
    w.mhp[boss] = Math.min(max, (w.mhp[boss] ?? 0) + max * fraction);
  }

  /** Bắt đầu một đòn với sát thương chuẩn `d`; trả số giây boss bận. */
  cast(id: BossMoveId, d: number): number {
    this.casting = id;
    const w = this.w;
    const { px, py } = w;
    const { bx, by, toPlayer: a } = this;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    switch (id) {
      case "re-dam":
        for (let k = 1; k <= 7; k++)
          this.add({
            x: bx + cos * k * 46,
            y: by + sin * k * 46,
            r: 27,
            wait: k * 0.12,
            warn: 0.9,
            burst: d,
          });
        return 2;
      case "mam-cay": {
        const summon = w.encounters.minion;
        if (!summon || this.sprouts.size > 0) return 0;
        const hp = (w.encounters.bossMaxHp * 0.004) / (summon.hp * w.rules.hpMult);
        for (let k = 0; k < 3; k++) {
          const t = a + ((k + 0.5) / 3) * TAU;
          const i = w.addMonster(summon, bx + Math.cos(t) * 95, by + Math.sin(t) * 95, hp);
          if (i < 0) continue;
          w.mminion[i] = 1;
          w.mspeed[i] = 0;
          this.sprouts.add(i);
        }
        this.after(9, () => this.wither(this.sprouts));
        return 2;
      }
      case "phun-doc":
        this.rooted = 1.1;
        this.add({
          kind: Shape.Cone,
          x: bx,
          y: by,
          r: 190,
          half: 0.5,
          angle: a,
          warn: 1.1,
          burst: d,
        });
        for (let k = 0; k < 4; k++) {
          const t = a + (k - 1.5) * 0.26;
          const r = 90 + (k % 2) * 65;
          this.add({
            x: bx + Math.cos(t) * r,
            y: by + Math.sin(t) * r,
            r: 34,
            warn: 1.1,
            live: 5,
            drain: 0.05,
            color: 0x84cc16,
          });
        }
        return 2;
      case "xoay-doc": {
        const dir = this.rng.chance(0.5) ? 1 : -1;
        this.rooted = 6.3;
        this.add({
          kind: Shape.Cone,
          x: bx,
          y: by,
          r: 170,
          half: 0.38,
          // Bắt đầu sau lưng người chơi theo chiều xoay nên luôn có đường chạy.
          angle: a - dir * 0.8,
          warn: 1.1,
          live: 5.2,
          spin: dir * 1.1,
          touch: d * 0.7,
          color: 0x84cc16,
        });
        return 6.5;
      }
      case "lao-lua": {
        const len = Math.hypot(px - bx, py - by) + 90;
        this.rooted = 1;
        this.add({
          kind: Shape.Rect,
          x: bx,
          y: by,
          r: len,
          half: 30,
          angle: a,
          warn: 1,
          burst: d * 1.1,
        });
        this.after(1, () => this.dash(bx + cos * len, by + sin * len, 0.45, 0.05));
        return 2.2;
      }
      case "chu-thap":
        this.rooted = 3.4;
        for (let n = 0; n < 2; n++)
          for (let k = 0; k < 4; k++)
            this.add({
              kind: Shape.Rect,
              x: bx,
              y: by,
              r: 300,
              half: 24,
              angle: a + (k + n / 2) * (TAU / 4),
              wait: n * 1.7,
              warn: 1.2,
              live: 0.5,
              burst: d,
              touch: d * 0.5,
              color: 0xfb923c,
            });
        return 3.8;
      case "gai-bang":
        this.rooted = 0.8;
        for (let k = 0; k < 9; k++) {
          const t = a + (k - 4) * 0.3;
          this.add({
            x: bx,
            y: by,
            r: 13,
            warn: 0.8,
            live: 2,
            vx: Math.cos(t) * 190,
            vy: Math.sin(t) * 190,
            touch: d * 0.8,
            slow: 2,
            color: 0x7dd3fc,
          });
        }
        return 1.8;
      case "vong-bang":
        this.add({
          kind: Shape.Ring,
          x: px,
          y: py,
          r: 195,
          half: 10,
          angle: this.rng.float(0, TAU),
          gap: 0.6,
          warn: 1,
          live: 2.9,
          grow: -58,
          touch: d,
          slow: 1.5,
          color: 0x7dd3fc,
        });
        return 3.6;
      case "chem-nua-vong":
        this.rooted = 1.2;
        this.add({
          kind: Shape.Cone,
          x: bx,
          y: by,
          r: 150,
          half: Math.PI / 2,
          angle: a,
          warn: 1.2,
          burst: d * 1.2,
        });
        return 1.8;
      case "quan-hon": {
        const t = this.rng.float(0, Math.PI);
        for (let n = 0; n < 2; n++)
          for (let k = 0; k < 5; k++) {
            // Hàng sau lệch nửa khoảng: đứng khe trước thì phải dời một bước.
            const off = (k - 2) * 92 + n * 46;
            this.add({
              kind: Shape.Rect,
              x: px - Math.sin(t) * off - Math.cos(t) * 320,
              y: py + Math.cos(t) * off - Math.sin(t) * 320,
              r: 640,
              half: 22,
              angle: t,
              wait: n * 1.3,
              warn: 1.3,
              live: 0.25,
              burst: d,
              color: 0xe2e8f0,
            });
          }
        return 3.2;
      }
      case "nhay-bo":
        this.rooted = 4;
        for (let n = 0; n < 3; n++)
          this.after(n * 1.25, () => {
            const x = w.px;
            const y = w.py;
            this.add({ x, y, r: 62, warn: 1.05, burst: d });
            this.after(0.7, () => this.dash(x, y, 0.35));
          });
        return 4.2;
      case "vong-mau":
        this.rooted = 5.4;
        this.add({
          x: bx,
          y: by,
          r: 145,
          warn: 1.3,
          live: 4,
          burst: d * 0.6,
          drain: 0.06,
          leech: 0.012,
          follow: "boss",
          color: 0xdc2626,
        });
        return 5.6;
      case "vong-kiem":
        this.rooted = 3.4;
        for (let k = 0; k < 12; k++) {
          const t = a + (k / 12) * TAU;
          this.add({
            x: bx,
            y: by,
            r: 13,
            warn: 0.9,
            live: 2.4,
            vx: Math.cos(t) * 200,
            vy: Math.sin(t) * 200,
            ax: -Math.cos(t) * 167,
            ay: -Math.sin(t) * 167,
            touch: d * 0.8,
            color: 0xfde68a,
          });
        }
        return 3.4;
      case "ban-co": {
        const size = 76;
        for (let n = 0; n < 2; n++)
          for (let i = -2; i <= 2; i++)
            for (let j = -2; j <= 2; j++) {
              if (Math.abs(i + j) % 2 !== n) continue;
              this.add({
                kind: Shape.Rect,
                x: px + (i - 0.5) * size,
                y: py + j * size,
                r: size,
                half: size / 2 - 3,
                wait: n * 1.4,
                warn: 1.3,
                burst: d,
              });
            }
        return 3.4;
      }
      case "dan-loi":
        this.add({
          x: px,
          y: py,
          r: 66,
          warn: 3,
          burst: d * 1.4,
          follow: "player",
          monsters: 0.6,
        });
        return 2.5;
      case "loi-cau":
        for (let k = 0; k < 8; k++) {
          const outer = k >= 3;
          this.add({
            x: bx,
            y: by,
            r: 17,
            warn: 1,
            live: 6,
            orbit: outer ? 150 : 80,
            angle: outer ? ((k - 3) / 5) * TAU : (k / 3) * TAU,
            spin: outer ? -0.8 : 1.3,
            follow: "boss",
            touch: d * 0.8,
            color: 0xc4b5fd,
          });
        }
        return 4;
      case "long-xuong": {
        const open = this.rng.float(0, TAU);
        // Khe rộng ba gai trong mười bốn chỗ.
        for (let k = 0; k < 11; k++) {
          const t = open + ((k + 2) / 14) * TAU;
          this.add({
            x: px + Math.cos(t) * 100,
            y: py + Math.sin(t) * 100,
            r: 18,
            warn: 0.8,
            live: 2.2,
            touch: d * 0.6,
            color: 0xe7e5e4,
          });
        }
        this.add({ x: px, y: py, r: 100, wait: 0.6, warn: 2.1, burst: d * 1.2 });
        return 3.2;
      }
      case "quy-hoi":
        return 0;
      case "sau-lung": {
        const x = px - w.facing * 72;
        w.fx.push(w.fxIndex("poof"), bx, by, 60);
        this.moveBoss(x, py);
        w.fx.push(w.fxIndex("khe-khong-gian"), x, py, 50);
        this.rooted = 1.1;
        this.nova(108, 1.1, d * 1.1, 0xc084fc);
        return 2;
      }
      case "phan-than": {
        const type = w.monsterTypes[w.mtype[this.boss] ?? 0];
        if (!type || this.fakes.size > 0) return 0;
        const hp = (w.encounters.bossMaxHp * 0.01) / (type.hp * w.rules.hpMult);
        const real = this.rng.int(0, 2);
        const dist = Math.max(110, Math.hypot(px - bx, py - by));
        for (let k = 0; k < 3; k++) {
          const t = a + Math.PI + (k / 3) * TAU;
          const x = px + Math.cos(t) * dist;
          const y = py + Math.sin(t) * dist;
          w.fx.push(w.fxIndex("poof"), x, y, 60);
          if (k === real) {
            this.moveBoss(x, y);
            continue;
          }
          const i = w.addMonster(type, x, y, hp, 0.5 * (w.mdmg[this.boss] ?? 1));
          if (i < 0) continue;
          w.mminion[i] = 1;
          this.fakes.add(i);
        }
        this.after(CLONE_SEC, () => this.wither(this.fakes));
        return 3;
      }
      case "lan-suong":
        w.fx.push(w.fxIndex("poof"), bx, by, 70);
        this.hidden = true;
        this.add({
          x: px,
          y: py,
          r: 72,
          warn: 2,
          burst: d * 1.2,
          follow: "player",
        });
        return 3;
      case "quat-duoi":
        this.rooted = 1.2;
        this.nova(150, 1.2, d * 1.1, 0x86efac);
        this.dim = 6;
        return 2;
      case "long-lua":
        for (let k = 0; k < 10; k++) {
          const t = this.rng.float(0, TAU);
          const r = k === 0 ? 0 : this.rng.float(45, 190);
          this.add({
            x: px + Math.cos(t) * r,
            y: py + Math.sin(t) * r,
            r: 38,
            wait: k * 0.13,
            warn: 1.4,
            burst: d,
          });
        }
        return 2.6;
      case "niet-ban":
        this.eggUsed = true;
        this.eggLeft = EGG_SEC;
        this.eggBroken = 0;
        this.eggHp = w.mhp[this.boss] ?? 0;
        this.rooted = EGG_SEC;
        return EGG_SEC + 1;
      case "kim-quang": {
        const dir = this.rng.chance(0.5) ? 1 : -1;
        this.rooted = 5.4;
        this.add({
          kind: Shape.Rect,
          x: bx,
          y: by,
          r: 330,
          half: 13,
          angle: a - dir * 0.7,
          warn: 1.2,
          live: 4.2,
          spin: dir * 0.75,
          touch: d * 0.9,
          color: 0xfde047,
        });
        return 5.6;
      }
      case "cuu-loi":
        for (let k = 0; k < 9; k++) {
          const last = k === 8;
          this.add({
            r: last ? 92 : 40,
            wait: k * 0.55,
            warn: last ? 1.5 : 0.9,
            burst: last ? d * 1.6 : d * 0.8,
            aim: true,
          });
        }
        return 5.8;
      case "sat-hong":
        this.rooted = 1.1;
        this.add({
          x: bx,
          y: by,
          r: 185,
          warn: 1.1,
          burst: d * 0.7,
          follow: "boss",
          push: 170,
        });
        return 2;
      case "loc-cat":
        for (let k = 0; k < 4; k++) {
          const t = a + (k - 1.5) * 0.8;
          this.add({
            x: bx + Math.cos(t) * 50,
            y: by + Math.sin(t) * 50,
            r: 30,
            warn: 1,
            live: 7,
            vx: Math.cos(t) * 95,
            vy: Math.sin(t) * 95,
            // Bay theo đường cong rộng, chiều xen kẽ.
            spin: k % 2 ? 0.55 : -0.55,
            touch: d * 0.7,
            color: 0xd6b370,
          });
        }
        return 4;
      case "hut-loi":
        this.rooted = 2.3;
        this.add({
          x: bx,
          y: by,
          r: 125,
          warn: 2.3,
          burst: d * 1.3,
          follow: "boss",
          push: -62,
        });
        return 3;
      case "nhat-thuc":
        this.rooted = 1.7;
        // Vành rộng quanh boss: chỉ sát chân boss là an toàn.
        this.add({
          kind: Shape.Ring,
          x: bx,
          y: by,
          r: 215,
          half: 130,
          warn: 1.7,
          burst: d * 1.1,
          follow: "boss",
          color: 0xfde68a,
        });
        return 2.4;
      case "luc-duc": {
        const dir = this.rng.chance(0.5) ? 1 : -1;
        this.rooted = 6;
        // Người chơi bắt đầu ở giữa hai tia.
        for (let k = 0; k < 4; k++)
          this.add({
            kind: Shape.Rect,
            x: bx,
            y: by,
            r: 330,
            half: 12,
            angle: a + (k + 0.5) * (TAU / 4),
            warn: 1.3,
            live: 4.5,
            spin: dir * 0.5,
            touch: d * 0.9,
            color: 0xfde68a,
          });
        return 6.2;
      }
      case "phi-luan":
        this.rooted = 1;
        for (let n = 0; n < 4; n++)
          this.after(n * 0.6, () => {
            const t = this.toPlayer;
            this.add({
              x: this.bx,
              y: this.by,
              r: 24,
              warn: 0.8,
              live: 2.4,
              vx: Math.cos(t) * 235,
              vy: Math.sin(t) * 235,
              touch: d * 0.9,
              color: 0xcbd5e1,
            });
          });
        return 3.4;
      case "ep-tuong": {
        const t = this.rng.float(0, Math.PI);
        const ux = Math.cos(t);
        const uy = Math.sin(t);
        for (const side of [-1, 1]) {
          // Hai khe lệch nhau nên phải qua từng bức một.
          const gap = this.rng.float(20, 80) * side;
          for (const end of [-1, 1]) {
            const from = gap + end * 46;
            this.add({
              kind: Shape.Rect,
              x: px + ux * side * 230 - uy * from,
              y: py + uy * side * 230 + ux * from,
              r: 260,
              half: 15,
              angle: t + (end * Math.PI) / 2,
              warn: 1.2,
              live: 4,
              vx: -ux * side * 105,
              vy: -uy * side * 105,
              touch: d,
              color: 0x94a3b8,
            });
          }
        }
        return 4.6;
      }
      case "xuc-tu":
        for (let n = 0; n < 5; n++)
          this.after(n * 0.55, () => {
            const t = this.rng.float(0, TAU);
            this.add({
              kind: Shape.Rect,
              x: w.px - Math.cos(t) * 170,
              y: w.py - Math.sin(t) * 170,
              r: 340,
              half: 20,
              angle: t,
              warn: 1,
              burst: d * 0.9,
            });
          });
        return 3.8;
      case "hai-ba":
        this.rooted = 5;
        for (let n = 0; n < 3; n++)
          this.add({
            kind: Shape.Ring,
            x: bx,
            y: by,
            r: 40,
            half: 11,
            angle: a + this.rng.float(-0.9, 0.9),
            gap: 0.5,
            wait: n * 1.2,
            warn: 1,
            live: 2.6,
            grow: 115,
            touch: d * 0.9,
            slow: 1,
            color: 0x38bdf8,
          });
        return 5.2;
      case "la-dao":
        this.rooted = 1;
        for (let n = 0; n < 3; n++) this.after(n * 0.75, () => this.leaves(6, 0.34, n % 2, d));
        return 3.4;
      case "tu-quy": {
        const own = w.hazards.season;
        const season = own >= 0 ? own : this.rng.int(0, SEASON_MOVES.length - 1);
        const look = SEASON_MOVES[season] ?? "chu-thap";
        if (look === "chu-thap") return this.cast(look, d);
        this.casting = look;
        if (look === "re-dam") {
          this.rooted = 2;
          // Sáu hàng rễ tỏa ra, người chơi bắt đầu ở giữa hai hàng.
          for (let k = 0; k < 6; k++)
            for (let n = 1; n <= 5; n++) {
              const t = a + ((k + 0.5) / 6) * TAU;
              this.add({
                x: bx + Math.cos(t) * n * 52,
                y: by + Math.sin(t) * n * 52,
                r: 29,
                wait: n * 0.14,
                warn: 1,
                burst: d,
              });
            }
          return 3;
        }
        if (look === "la-dao") {
          this.rooted = 2.4;
          for (let n = 0; n < 2; n++) this.after(n * 1.2, () => this.leaves(14, TAU / 14, n, d));
          return 4;
        }
        this.cast(look, d);
        this.after(1.9, () => this.cast(look, d));
        return 5.4;
      }
      case "cuu-thu":
        this.rooted = 2.8;
        for (let n = 0; n < 2; n++)
          for (let k = 0; k < 9; k++)
            this.add({
              kind: Shape.Rect,
              x: bx,
              y: by,
              r: 300,
              half: 17,
              // Loạt đầu chừa khe ngay chỗ người chơi, loạt sau phun đúng vào các khe đó.
              angle: a + ((k + (1 - n) / 2) / 9) * TAU,
              wait: n * 1.3,
              warn: 1.2,
              live: 0.25,
              burst: d,
              color: 0xd6b370,
            });
        return 3.4;
      case "ap-mon": {
        const base = this.rng.float(0, Math.PI);
        for (let n = 0; n < 2; n++)
          this.after(n * 2.4, () => {
            const t = base + (n * Math.PI) / 2;
            const open = this.rng.chance(0.5) ? 1 : -1;
            for (let k = -3; k <= 3; k++) {
              if (k === open) continue;
              this.add({
                kind: Shape.Rect,
                x: w.px - Math.sin(t) * k * 66 - Math.cos(t) * 320,
                y: w.py + Math.cos(t) * k * 66 - Math.sin(t) * 320,
                r: 640,
                half: 33,
                angle: t,
                warn: 1.7,
                burst: d * 1.2,
                color: 0xfcd34d,
              });
            }
          });
        return 4.8;
      }
      case "muon-chieu":
        return 0;
    }
  }

  /** Một loạt lá xòe về phía người chơi, bay vòng cung. */
  private leaves(count: number, step: number, side: number, d: number): void {
    const a = this.toPlayer;
    for (let k = 0; k < count; k++) {
      const t = a + (k - (count - 1) / 2) * step;
      this.add({
        x: this.bx,
        y: this.by,
        r: 13,
        warn: 0.8,
        live: 2.4,
        vx: Math.cos(t) * 180,
        vy: Math.sin(t) * 180,
        spin: side ? 0.45 : -0.45,
        touch: d * 0.8,
        look: "la-dao",
        color: 0xfbbf24,
      });
    }
  }

  update(dt: number): void {
    const w = this.w;
    if (this.slowLeft > 0) this.slowLeft -= dt;
    if (this.dim > 0) this.dim -= dt;
    if (this.pushLeft > 0) {
      this.pushLeft -= dt;
      w.slideTo(w.px + this.pushX * dt, w.py + this.pushY * dt);
    }
    if (this.boss < 0) return;
    if (this.rooted > 0) this.rooted -= dt;
    // Duyệt trên bản chụp: đòn chạy xong có thể xếp thêm đòn mới.
    for (let k = 0; k < this.queue.length;) {
      const q = this.queue[k];
      if (!q || q.at > w.t) k++;
      else {
        this.queue.splice(k, 1);
        q.run();
      }
    }
    this.updateDash(dt);
    if (this.sprouts.size > 0) this.healBoss(0.004 * this.sprouts.size * dt);
    this.updateEgg(dt);
    for (const s of this.shapes) if (s.on) this.updateShape(s, dt);
  }

  private updateDash(dt: number): void {
    if (this.dashLeft <= 0) return;
    this.dashLeft -= dt;
    this.moveBoss(this.bx + this.dashX * dt, this.by + this.dashY * dt);
    if (this.trailDamage <= 0) return;
    this.trailIn -= dt;
    if (this.trailIn > 0) return;
    this.trailIn = 0.06;
    this.add({
      x: this.bx,
      y: this.by,
      r: 26,
      warn: 0.3,
      live: 4,
      drain: this.trailDamage,
      look: "lao-lua",
      color: 0xfb923c,
    });
  }

  private updateEgg(dt: number): void {
    if (this.eggLeft <= 0) return;
    const w = this.w;
    const lost = this.eggHp - (w.mhp[this.boss] ?? 0);
    this.eggBroken = Math.min(1, Math.max(0, lost / (w.encounters.bossMaxHp * EGG_BREAK)));
    this.eggLeft -= dt;
    if (this.eggBroken >= 1) {
      this.eggLeft = 0;
      this.rooted = 2.5;
      w.notice = "Đã phá trứng Niết Bàn!";
    } else if (this.eggLeft <= 0) {
      this.restore(EGG_HEAL);
      w.notice = "Phượng hoàng Niết Bàn, hồi máu!";
      w.fx.push(w.fxIndex("chan-hoa"), this.bx, this.by, 90);
    }
  }

  /** Độ sâu của (x, y) trong vùng, pixel; âm hoặc 0 là ở ngoài. */
  depth(s: LiveShape, x: number, y: number): number {
    const dx = x - s.x;
    const dy = y - s.y;
    if (s.kind === Shape.Rect) {
      const cos = Math.cos(s.angle);
      const sin = Math.sin(s.angle);
      const along = dx * cos + dy * sin;
      const across = Math.abs(dy * cos - dx * sin);
      return Math.min(s.half - across, along, s.r - along);
    }
    const d = Math.hypot(dx, dy);
    if (s.kind === Shape.Circle) return s.r - d;
    const turn = Math.abs(Math.atan2(Math.sin(this.off(s, dx, dy)), Math.cos(this.off(s, dx, dy))));
    if (s.kind === Shape.Cone) return Math.min(s.r - d, (s.half - turn) * d);
    return Math.min(s.half - Math.abs(d - s.r), (turn - s.gap) * d);
  }

  private off(s: LiveShape, dx: number, dy: number): number {
    return Math.atan2(dy, dx) - s.angle;
  }

  private updateShape(s: LiveShape, dt: number): void {
    const w = this.w;
    if (s.wait > 0) {
      s.wait -= dt;
      if (s.wait <= 0 && s.aim) [s.x, s.y] = [w.px, w.py];
      return;
    }
    if (s.orbit > 0) {
      if (s.fired) s.angle += s.spin * dt;
      s.x = this.bx + Math.cos(s.angle) * s.orbit;
      s.y = this.by + Math.sin(s.angle) * s.orbit;
    } else if (s.follow === "boss") [s.x, s.y] = [this.bx, this.by];
    else if (s.follow === "player" && !s.fired && s.warn > LOCK_SEC) [s.x, s.y] = [w.px, w.py];

    if (!s.fired) {
      if (s.push < 0) this.pull(s, dt);
      s.warn -= dt;
      if (s.warn > 0) return;
      s.fired = true;
      this.fire(s);
      if (s.live <= 0) s.on = false;
      return;
    }
    s.live -= dt;
    if (s.live <= 0) {
      s.on = false;
      return;
    }
    this.travel(s, dt);
    if (this.depth(s, w.px, w.py) <= 0) return;
    if (s.drain > 0) w.drainHp(w.maxHp * s.drain * dt);
    if (s.leech > 0) this.healBoss(s.leech * dt);
    if (s.touch > 0 && !s.spent && w.invuln <= 0) {
      const flying = s.vx !== 0 || s.vy !== 0;
      if (flying) s.spent = s.spin === 0;
      if (s.slow > 0) this.slowLeft = s.slow;
      w.hurtPlayer(s.touch, false, combatElement(w.zone));
    }
  }

  /** Vật bay, vùng xoay, vòng khép lại. */
  private travel(s: LiveShape, dt: number): void {
    if (s.orbit > 0) return;
    if (s.vx !== 0 || s.vy !== 0) {
      s.vx += s.ax * dt;
      s.vy += s.ay * dt;
      if (s.spin !== 0) {
        const c = Math.cos(s.spin * dt);
        const n = Math.sin(s.spin * dt);
        [s.vx, s.vy] = [s.vx * c - s.vy * n, s.vx * n + s.vy * c];
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    } else s.angle += s.spin * dt;
    s.r += s.grow * dt;
  }

  private fire(s: LiveShape): void {
    const w = this.w;
    // Bản chụp lúc nổ: vùng nổ một lần tắt ngay trong bước này nên phần vẽ không kịp thấy.
    if (this.blasts.length < BLAST_CAPACITY) this.blasts.push({ ...s });
    if (this.hidden) {
      // Yêu giao trồi lên đúng chỗ đã báo.
      this.hidden = false;
      this.moveBoss(s.x, s.y);
      this.rooted = 0.8;
    }
    if (this.depth(s, w.px, w.py) > 0) {
      if (s.burst > 0) w.hurtPlayer(s.burst, true, combatElement(w.zone));
      if (s.slow > 0 && s.burst > 0) this.slowLeft = s.slow;
      if (s.push > 0) {
        const d = Math.hypot(w.px - s.x, w.py - s.y) || 1;
        this.pushLeft = 0.35;
        this.pushX = ((w.px - s.x) / d) * (s.push / 0.35);
        this.pushY = ((w.py - s.y) / d) * (s.push / 0.35);
      }
    }
    if (s.monsters > 0) w.blastMonsters(s.x, s.y, s.r, s.monsters);
  }

  /** Hấp: kéo người chơi về phía boss, chậm hơn tốc độ chạy nên luôn thoát được. */
  private pull(s: LiveShape, dt: number): void {
    const w = this.w;
    const dx = s.x - w.px;
    const dy = s.y - w.py;
    const d = Math.hypot(dx, dy);
    if (d < 20 || d > 420) return;
    w.slideTo(w.px - (dx / d) * s.push * dt, w.py - (dy / d) * s.push * dt);
  }
}

/** Đòn riêng của boss trong một trận: mã và sát thương chuẩn. */
export type BossSpecial = Boss["special"];
