import {
  GAME_DATA,
  type GameData,
  type Monster,
  Rng,
  pickSpawn,
  spawnBudget,
  xpToNext,
  type Zone,
} from "@tt/shared";
import { SpatialHash } from "./spatial-hash.ts";

export interface RunStart {
  readonly seed: string;
  readonly zoneId: string;
  readonly characterId: string;
  /** Kích thước khung nhìn theo pixel trận, để sinh yêu thú ngay ngoài màn hình. */
  readonly viewW: number;
  readonly viewH: number;
}

export const GEM_CAPACITY = 600;
const ELITE_HEADROOM = 32;
const SCRATCH = 64;
const TAU = Math.PI * 2;

/** Trạng thái một viên linh khí. */
const Gem = { Free: 0, Idle: 1, Flying: 2 } as const;

/**
 * Mô phỏng trận survivors, chạy theo bước cố định và không phụ thuộc Phaser (mục 2.8).
 * Mọi thực thể nằm trong mảng cấp phát sẵn (struct of arrays); một bước không tạo object mới.
 * Phaser chỉ đọc các mảng này để vẽ.
 */
export class World {
  readonly data: GameData;
  readonly zone: Zone;
  readonly monsterTypes: readonly Monster[];
  private readonly monsterById: ReadonlyMap<string, Monster>;
  private readonly typeIndex: ReadonlyMap<string, number>;
  private readonly rngSpawn: Rng;
  private readonly rngMisc: Rng;
  private readonly spawnRadius: number;

  t = 0;
  steps = 0;

  // Người chơi
  px = 0;
  py = 0;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  magnet: number;
  readonly playerRadius: number;
  invuln = 0;
  facing: 1 | -1 = 1;
  xp = 0;
  level = 1;
  /** Số lần lên cấp chưa xử lý (T08 mở bảng chọn cho mỗi lần). */
  pendingLevelUps = 0;
  kills = 0;
  dead = false;
  timeUp = false;

  // Yêu thú
  readonly capacity: number;
  readonly mx: Float32Array;
  readonly my: Float32Array;
  readonly mhp: Float32Array;
  readonly mtype: Uint8Array;
  readonly malive: Uint8Array;
  readonly mflip: Int8Array;
  private readonly freeMonsters: Int32Array;
  private freeMonsterTop: number;
  alive = 0;
  aliveNormal = 0;
  spawned = 0;
  /** Lần sinh bị dồn thành cộng máu vì đã đủ 400 con. */
  overflowed = 0;

  // Linh khí
  readonly gx: Float32Array;
  readonly gy: Float32Array;
  readonly gval: Float32Array;
  readonly gstate: Uint8Array;
  private readonly gspeed: Float32Array;
  private readonly freeGems: Int32Array;
  private freeGemTop: number;
  gems = 0;
  private lastGem = -1;

  private readonly hash: SpatialHash;
  private readonly scratch = new Int32Array(SCRATCH);

  constructor(start: RunStart, data: GameData = GAME_DATA) {
    this.data = data;
    const zone = data.zones.find((z) => z.id === start.zoneId);
    if (!zone) throw new RangeError(`không có giới "${start.zoneId}"`);
    this.zone = zone;
    this.monsterTypes = data.monsters;
    this.monsterById = new Map(data.monsters.map((m) => [m.id, m]));
    this.typeIndex = new Map(data.monsters.map((m, i) => [m.id, i]));
    const root = Rng.fromSeed(start.seed);
    this.rngSpawn = root.fork("spawn");
    this.rngMisc = root.fork("misc");
    this.spawnRadius = Math.hypot(start.viewW / 2, start.viewH / 2) + 16;

    const p = data.runRules.player;
    this.maxHp = p.baseHp;
    this.hp = p.baseHp;
    this.moveSpeed = p.moveSpeed;
    this.magnet = p.magnet;
    this.playerRadius = p.radius;

    const cap = data.runRules.maxAliveMonsters + ELITE_HEADROOM;
    this.capacity = cap;
    this.mx = new Float32Array(cap);
    this.my = new Float32Array(cap);
    this.mhp = new Float32Array(cap);
    this.mtype = new Uint8Array(cap);
    this.malive = new Uint8Array(cap);
    this.mflip = new Int8Array(cap);
    this.freeMonsters = new Int32Array(cap);
    for (let i = 0; i < cap; i++) this.freeMonsters[i] = cap - 1 - i;
    this.freeMonsterTop = cap;

    this.gx = new Float32Array(GEM_CAPACITY);
    this.gy = new Float32Array(GEM_CAPACITY);
    this.gval = new Float32Array(GEM_CAPACITY);
    this.gstate = new Uint8Array(GEM_CAPACITY);
    this.gspeed = new Float32Array(GEM_CAPACITY);
    this.freeGems = new Int32Array(GEM_CAPACITY);
    for (let i = 0; i < GEM_CAPACITY; i++) this.freeGems[i] = GEM_CAPACITY - 1 - i;
    this.freeGemTop = GEM_CAPACITY;

    const biggest = data.monsters.reduce((m, x) => Math.max(m, x.radius), 0);
    this.hash = new SpatialHash(cap, Math.max(16, biggest * 2));
  }

  get xpToNext(): number {
    return xpToNext(this.level, this.data.runRules);
  }

  /** Một bước mô phỏng. (ix, iy) là hướng di chuyển, độ dài tối đa 1. */
  step(dt: number, ix: number, iy: number): void {
    if (this.dead) return;
    this.steps++;
    // Nhân thay vì cộng dồn để 54.000 bước không trôi số thực (900 thay vì 899,9999).
    this.t = Math.round(this.steps * dt * 1e6) / 1e6;
    if (!this.timeUp && this.t >= this.zone.durationSec) this.timeUp = true;

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    this.px += ix * this.moveSpeed * dt;
    this.py += iy * this.moveSpeed * dt;
    if (ix !== 0) this.facing = ix < 0 ? -1 : 1;
    if (this.invuln > 0) this.invuln -= dt;

    this.spawn();
    this.rebuildHash();
    this.moveMonsters(dt);
    this.updateGems(dt);
  }

  private spawn(): void {
    const budget = spawnBudget(this.zone, this.t);
    const max = this.data.runRules.maxAliveMonsters;
    while (this.spawned < budget) {
      this.spawned++;
      const { monster, hpScale } = pickSpawn(this.rngSpawn, this.zone, this.t, this.monsterById);
      if (this.aliveNormal >= max) {
        // Đủ 400 con: cộng máu cho một con đang sống thay vì sinh thêm (mục 1.9).
        const i = this.randomAlive();
        if (i >= 0) this.mhp[i] = (this.mhp[i] ?? 0) + monster.hp * hpScale;
        this.overflowed++;
        continue;
      }
      const a = this.rngSpawn.float(0, TAU);
      this.addMonster(
        monster,
        this.px + Math.cos(a) * this.spawnRadius,
        this.py + Math.sin(a) * this.spawnRadius,
        hpScale,
      );
    }
  }

  /** Thêm một yêu thú bất kỳ (tinh anh, boss ở T09 cũng dùng hàm này). Trả chỉ số ô hoặc -1. */
  addMonster(m: Monster, x: number, y: number, hpScale = 1): number {
    if (this.freeMonsterTop === 0) return -1;
    const i = this.freeMonsters[--this.freeMonsterTop] ?? -1;
    this.mx[i] = x;
    this.my[i] = y;
    this.mhp[i] = m.hp * hpScale;
    this.mtype[i] = this.typeIndex.get(m.id) ?? 0;
    this.malive[i] = 1;
    this.alive++;
    if (m.tier === "normal") this.aliveNormal++;
    return i;
  }

  private randomAlive(): number {
    if (this.alive === 0) return -1;
    let i = this.rngMisc.int(0, this.capacity - 1);
    for (let k = 0; k < this.capacity; k++, i = (i + 1) % this.capacity) {
      if (this.malive[i]) return i;
    }
    return -1;
  }

  private rebuildHash(): void {
    this.hash.clear();
    for (let i = 0; i < this.capacity; i++) {
      if (this.malive[i]) this.hash.insert(i, this.mx[i] ?? 0, this.my[i] ?? 0);
    }
  }

  private moveMonsters(dt: number): void {
    const types = this.monsterTypes;
    const far = this.spawnRadius * 1.6;
    const pr = this.playerRadius;
    const out = this.scratch;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.malive[i]) continue;
      const m = types[this.mtype[i] ?? 0];
      if (!m) continue;
      let x = this.mx[i] ?? 0;
      let y = this.my[i] ?? 0;
      let dx = this.px - x;
      let dy = this.py - y;
      let d = Math.hypot(dx, dy);

      // Bị bỏ quá xa: đưa về vòng sinh để mật độ quanh người chơi không thưa đi.
      if (d > far) {
        const a = this.rngMisc.float(0, TAU);
        x = this.px + Math.cos(a) * this.spawnRadius;
        y = this.py + Math.sin(a) * this.spawnRadius;
        dx = this.px - x;
        dy = this.py - y;
        d = this.spawnRadius;
      }
      if (d > 0.001) {
        x += (dx / d) * m.speed * dt;
        y += (dy / d) * m.speed * dt;
        this.mflip[i] = dx < 0 ? 1 : 0;
      }

      // Tách nhau ra để bầy không dồn thành một chấm.
      const n = this.hash.query(x, y, m.radius * 2, out);
      for (let k = 0; k < n; k++) {
        const j = out[k] ?? -1;
        if (j === i || j < 0) continue;
        const o = types[this.mtype[j] ?? 0];
        if (!o) continue;
        const ox = x - (this.mx[j] ?? 0);
        const oy = y - (this.my[j] ?? 0);
        const min = (m.radius + o.radius) * 0.8;
        const d2 = ox * ox + oy * oy;
        if (d2 > 0.0001 && d2 < min * min) {
          const dd = Math.sqrt(d2);
          const push = ((min - dd) / dd) * 0.5;
          x += ox * push;
          y += oy * push;
        }
      }
      this.mx[i] = x;
      this.my[i] = y;

      // Chạm người chơi.
      if (this.invuln <= 0) {
        const cx = this.px - x;
        const cy = this.py - y;
        const r = pr + m.radius;
        if (cx * cx + cy * cy < r * r) this.hurtPlayer(m.damage);
      }
    }
  }

  private hurtPlayer(dmg: number): void {
    this.hp -= dmg;
    this.invuln = this.data.runRules.player.invulnSec;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
    }
  }

  /** Diệt yêu thú ở ô i: rơi linh khí, giải phóng ô. */
  killMonster(i: number): void {
    if (!this.malive[i]) return;
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    this.malive[i] = 0;
    this.alive--;
    this.freeMonsters[this.freeMonsterTop++] = i;
    if (!m) return;
    if (m.tier === "normal") {
      this.aliveNormal--;
      this.kills++;
    }
    if (m.xp > 0) this.dropGem(this.mx[i] ?? 0, this.my[i] ?? 0, m.xp);
  }

  private dropGem(x: number, y: number, value: number): void {
    if (this.freeGemTop === 0) {
      // Đầy: dồn giá trị vào viên rơi gần nhất thay vì tạo viên mới.
      if (this.lastGem >= 0) this.gval[this.lastGem] = (this.gval[this.lastGem] ?? 0) + value;
      return;
    }
    const g = this.freeGems[--this.freeGemTop] ?? 0;
    this.gx[g] = x;
    this.gy[g] = y;
    this.gval[g] = value;
    this.gstate[g] = Gem.Idle;
    this.gspeed[g] = 0;
    this.gems++;
    this.lastGem = g;
  }

  private updateGems(dt: number): void {
    const m2 = this.magnet * this.magnet;
    const pickR = this.playerRadius + 2;
    for (let g = 0; g < GEM_CAPACITY; g++) {
      const s = this.gstate[g];
      if (s === Gem.Free) continue;
      const dx = this.px - (this.gx[g] ?? 0);
      const dy = this.py - (this.gy[g] ?? 0);
      const d2 = dx * dx + dy * dy;
      if (s === Gem.Idle) {
        if (d2 < m2) this.gstate[g] = Gem.Flying;
        else continue;
      }
      if (d2 < pickR * pickR) {
        this.collectGem(g);
        continue;
      }
      // Bay về phía người chơi, tăng tốc dần để luôn đuổi kịp.
      const sp = (this.gspeed[g] ?? 0) + 400 * dt;
      this.gspeed[g] = sp;
      const d = Math.sqrt(d2);
      const stepLen = Math.min(d, sp * dt);
      this.gx[g] = (this.gx[g] ?? 0) + (dx / d) * stepLen;
      this.gy[g] = (this.gy[g] ?? 0) + (dy / d) * stepLen;
    }
  }

  private collectGem(g: number): void {
    this.xp += this.gval[g] ?? 0;
    this.gstate[g] = Gem.Free;
    this.freeGems[this.freeGemTop++] = g;
    this.gems--;
    if (this.lastGem === g) this.lastGem = -1;
    for (let need = this.xpToNext; this.xp >= need; need = this.xpToNext) {
      this.xp -= need;
      this.level++;
      this.pendingLevelUps++;
    }
  }

  /** Hút toàn bộ linh khí (nam châm, T09 dùng lại). */
  magnetizeAll(): void {
    for (let g = 0; g < GEM_CAPACITY; g++)
      if (this.gstate[g] === Gem.Idle) this.gstate[g] = Gem.Flying;
  }

  /** Diệt mọi yêu thú trong bán kính r quanh người chơi. Dùng cho thử nghiệm và bạo phá phù. */
  killWithin(r: number): number {
    let n = 0;
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.malive[i]) continue;
      const dx = (this.mx[i] ?? 0) - this.px;
      const dy = (this.my[i] ?? 0) - this.py;
      if (dx * dx + dy * dy <= r2) {
        this.killMonster(i);
        n++;
      }
    }
    return n;
  }

  /** Chỉ để thử hiệu năng: sinh thêm yêu thú thường cho tới khi có `target` con. */
  fillTo(target: number): void {
    const max = Math.min(target, this.data.runRules.maxAliveMonsters);
    while (this.aliveNormal < max) {
      const { monster, hpScale } = pickSpawn(this.rngMisc, this.zone, this.t, this.monsterById);
      const a = this.rngMisc.float(0, TAU);
      const r = this.rngMisc.float(this.spawnRadius * 0.4, this.spawnRadius);
      if (
        this.addMonster(
          monster,
          this.px + Math.cos(a) * r,
          this.py + Math.sin(a) * r,
          hpScale * 1000,
        ) < 0
      )
        break;
    }
  }
}
