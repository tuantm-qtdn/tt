import type { ActiveSkill, ElementId } from "@tt/shared";
import type * as Phaser from "phaser";
import { Item, ITEM_CAPACITY, TELEGRAPH_CAPACITY } from "./sim/encounters.ts";
import type { World } from "./sim/world.ts";

/** Hiệu ứng trong trận không phải đòn đánh. Chỉ vẽ từ World, không bao giờ ghi vào World. */

const SLOW_MARK: Readonly<Record<ElementId, string>> = {
  kim: "slowed",
  moc: "sleep",
  thuy: "frozen",
  hoa: "slowed",
  tho: "slowed",
};
const STUN_MARK: Readonly<Record<ElementId, string>> = {
  kim: "stunned",
  moc: "sleep",
  thuy: "frozen",
  hoa: "stunned",
  tho: "petrified",
};
const BURN_MARK: Readonly<Record<ElementId, string>> = {
  kim: "bleeding",
  moc: "poisoned",
  thuy: "poisoned",
  hoa: "burning",
  tho: "bleeding",
};
/** Chiêu có dấu riêng, khác dấu chung của hệ. */
const SKILL_MARK: Readonly<Record<string, string>> = {
  "me-vu": "confused",
  "dan-hon": "cursed",
  "co-doc-chu": "cursed",
  "van-chu": "cursed",
  "hap-nguyen": "charmed",
  "ta-nhan": "charmed",
  "thuy-van": "slowed",
  "nhuoc-thuy-than-tien": "slowed",
};

/** Dấu hiện trên yêu thú dính hiệu ứng kèm của chiêu; null là chiêu không kèm gì. */
export function markOf(skill: Pick<ActiveSkill, "id" | "element" | "rider">): string | null {
  if (!skill.rider || skill.rider.kind === "leech") return null;
  const own = SKILL_MARK[skill.id];
  if (own) return own;
  const by = { slow: SLOW_MARK, stun: STUN_MARK, burn: BURN_MARK }[skill.rider.kind];
  return by[skill.element];
}

/** Dấu vẽ cả một thân người phủ lên yêu thú thì để mờ, còn nhận ra con gì ở dưới. */
const MARK_ALPHA: Readonly<Record<string, number>> = {
  frozen: 0.55,
  poisoned: 0.5,
  petrified: 0.7,
};
/** Chiều cao thân người trong bộ hiệu ứng, pixel. */
const BODY_H = 42;
const MARK_POOL = 24;

interface ItemLook {
  key: string;
  scale: number;
  /** Cao hơn vật phẩm bao nhiêu; 0 là đứng dưới chân, phía sau. */
  up: number;
}
const ITEM_FX: Readonly<Record<number, ItemLook>> = {
  [Item.Heal]: { key: "heart-pickup", scale: 0.6, up: 12 },
  [Item.Magnet]: { key: "crystal-shard", scale: 0.55, up: 12 },
  [Item.Bomb]: { key: "power-star", scale: 0.5, up: 12 },
  [Item.Chest]: { key: "key-glint", scale: 0.6, up: 14 },
  [Item.BossChest]: { key: "loot-beam", scale: 0.9, up: 0 },
};

interface Decor {
  key: string;
  scale: number;
  /** Bay lượn thay vì đứng yên. */
  fly?: number;
}
const TORCH: Decor = { key: "torch", scale: 0.8 };
const BRAZIER: Decor = { key: "brazier", scale: 0.7 };
const CAMPFIRE: Decor = { key: "campfire", scale: 0.7 };
const CANDLE: Decor = { key: "candle", scale: 0.8 };
const FOUNTAIN: Decor = { key: "fountain", scale: 0.8 };
const DRIP: Decor = { key: "drip", scale: 0.8 };
const PLASMA: Decor = { key: "plasma-ball", scale: 0.6 };
const BIRD: Decor = { key: "bird", scale: 0.7, fly: 46 };
const FISH: Decor = { key: "fish-school", scale: 0.6, fly: 6 };
const BUTTERFLY: Decor = { key: "butterfly", scale: 0.35, fly: 10 };

/** Cảnh vật động của từng giới, chỉ để nhìn: không cản đường và nhạt hơn yêu thú. */
export const ZONE_DECOR: Readonly<Record<string, readonly Decor[]>> = {
  "thanh-van-son": [BUTTERFLY, BIRD],
  "van-doc-trach": [DRIP, BUTTERFLY],
  "hoa-diem-son": [CAMPFIRE, BRAZIER],
  "han-bang-coc": [FOUNTAIN, BIRD],
  "co-chien-truong": [CAMPFIRE, TORCH],
  "huyet-hai": [CANDLE, DRIP],
  "van-kiem-trung": [TORCH, BIRD],
  "loi-vuc": [PLASMA],
  "cuu-u-minh-phu": [CANDLE, TORCH],
  "hu-khong-loan-luu": [PLASMA, CANDLE],
  "thai-hu-me-lam": [BUTTERFLY, FOUNTAIN],
  "phan-thien-co-tran": [BRAZIER, TORCH],
  "thien-kiep-dai": [PLASMA, BRAZIER],
  "thai-co-sa-mac": [CAMPFIRE, BIRD],
  "hon-don-hai": [FOUNTAIN, PLASMA],
  "thien-quang-dien": [CANDLE, BUTTERFLY],
  "thien-co-thanh": [BRAZIER, PLASMA],
  "quy-khu-tham-uyen": [FISH, FOUNTAIN],
  "kien-moc-than-khu": [BUTTERFLY, FOUNTAIN],
  "con-luan-thien-mon": [BRAZIER, BIRD],
};
const DECOR_CELL = 300;
const DECOR_POOL = 9;
const DECOR_CHANCE = 0.45;

const SHRINE_WAIT = "dan-cho";
const SHRINE_STAND = "dan-bat-quai";
const SHRINE_FIGHT = "dan-sat";
/** Bán kính vòng ngoài của trận bát quái trong hình gốc. */
const STAND_REACH = 80;

/** Nạp cho mọi trận. */
export const EVENT_FX = [
  "respawn-beam",
  "spawn-portal",
  "egg-hatch",
  "summon-rise",
  "shatter-death",
  "dissolve-burn",
  "disintegrate",
  "coin-drop",
  "impact-frame",
  "hit-flash",
  "firework-rocket",
  "damage-number",
  "crit-number",
  "exclamation",
  "heart-lost",
  "health-bar-hit",
  "scanner",
  "blessing",
  SHRINE_WAIT,
  SHRINE_STAND,
  SHRINE_FIGHT,
  ...Object.values(ITEM_FX).map((x) => x.key),
];

export const decorFx = (zoneId: string): string[] => (ZONE_DECOR[zoneId] ?? []).map((d) => d.key);

/** Phần của RunScene mà lớp này cần. */
export interface FxStage {
  /** Khung đang tới lượt của hiệu ứng lặp; null khi chưa nạp xong. */
  frame(key: string, offset: number): string | null;
  origin(key: string): readonly [number, number];
  /** Phát một lần theo tỉ lệ hình gốc. */
  once(key: string, x: number, y: number, scale: number): Phaser.GameObjects.Sprite | null;
  /** Như `once` nhưng đi theo tu sĩ. */
  onSelf(key: string, scale: number): Phaser.GameObjects.Sprite | null;
}

const hash = (x: number, y: number, k: number): number => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const LOW_HP = 0.3;
const HEART_GAP_SEC = 3;
const WARN_GAP_SEC = 2.5;
/** Cuối trận bạo kích liên tục, giãn ra để không che mất yêu thú. */
const CRIT_GAP_SEC = 0.15;

export class WorldFx {
  private readonly marks: Phaser.GameObjects.Image[];
  private readonly items: Phaser.GameObjects.Image[];
  private readonly decor: Phaser.GameObjects.Image[];
  private readonly shrine: Phaser.GameObjects.Image;
  private look: readonly Decor[] = [];
  private hp: number;
  private nextHeart = 0;
  private nextWarn = 0;
  private nextCrit = 0;
  private warned = false;
  private arrived: boolean;
  private shrineOn = false;
  private fell = false;
  private readonly calm: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    private readonly stage: FxStage,
    atlas: string,
  ) {
    const pool = (n: number, depth: number) =>
      Array.from({ length: n }, () =>
        scene.add.image(0, 0, atlas, "gem").setVisible(false).setDepth(depth),
      );
    this.marks = pool(MARK_POOL, 12);
    this.items = pool(ITEM_CAPACITY, 7);
    this.decor = pool(DECOR_POOL, -4);
    this.shrine = scene.add.image(0, 0, atlas, "gem").setVisible(false).setDepth(5);
    this.dress();
    this.hp = world.hp;
    this.arrived = world.t > 1;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** Đồ trang trí theo giới đang đánh; tháp gọi lại khi sang trọng mới. */
  dress(): void {
    this.look = ZONE_DECOR[this.world.zone.id] ?? [];
    for (const s of this.decor) s.setVisible(false);
  }

  /** Hiện một khung của hiệu ứng lặp; chưa nạp xong thì ẩn. */
  private show(
    s: Phaser.GameObjects.Image,
    key: string,
    offset: number,
    x: number,
    y: number,
    scale: number,
  ): boolean {
    const frame = this.stage.frame(key, offset);
    if (frame === null) {
      s.setVisible(false);
      return false;
    }
    const [ox, oy] = this.stage.origin(key);
    if (s.texture.key !== key) s.setTexture(key, frame);
    else s.setFrame(frame, false, false);
    s.setOrigin(ox, oy).setScale(scale).setPosition(x, y).setVisible(true);
    return true;
  }

  /** Dấu trạng thái của yêu thú i, theo chiêu gây ra. */
  private markAt(i: number): string | null {
    const w = this.world;
    const skill = w.markSkill(i);
    const own = skill ? markOf(skill) : null;
    if ((w.mstun[i] ?? 0) > 0) return skill?.rider?.kind === "stun" ? own : "stunned";
    if ((w.mburnSec[i] ?? 0) > 0) {
      const by = w.burnSkill(i);
      return by ? markOf(by) : "burning";
    }
    if (w.isSlowed(i)) return skill?.rider?.kind === "slow" ? own : "slowed";
    return null;
  }

  private syncMarks(cam: Phaser.Cameras.Scene2D.Camera): void {
    const w = this.world;
    const v = cam.worldView;
    let n = 0;
    for (let i = 0; i < w.capacity && n < MARK_POOL; i++) {
      if (!w.malive[i]) continue;
      const x = w.mx[i] ?? 0;
      const y = w.my[i] ?? 0;
      if (x < v.x || x > v.right || y < v.y || y > v.bottom) continue;
      const key = this.markAt(i);
      const s = this.marks[n];
      if (!key || !s) continue;
      const r = w.monsterRadius(i);
      const scale = Math.min(2, (r * 2.4) / BODY_H);
      if (this.show(s, key, i, x, y + r, scale)) {
        s.setAlpha(MARK_ALPHA[key] ?? 0.9);
        n++;
      }
    }
    for (; n < MARK_POOL; n++) this.marks[n]?.setVisible(false);
  }

  private syncDecor(cam: Phaser.Cameras.Scene2D.Camera): void {
    if (this.look.length === 0) return;
    const t = this.world.t;
    const v = cam.worldView;
    const M = 80;
    let n = 0;
    for (let cy = Math.floor((v.y - M) / DECOR_CELL); cy <= (v.bottom + M) / DECOR_CELL; cy++)
      for (let cx = Math.floor((v.x - M) / DECOR_CELL); cx <= (v.right + M) / DECOR_CELL; cx++) {
        const s = this.decor[n];
        if (!s || hash(cx, cy, 1) > DECOR_CHANCE) continue;
        const d = this.look[Math.floor(hash(cx, cy, 2) * this.look.length)];
        if (!d) continue;
        let x = (cx + 0.15 + 0.7 * hash(cx, cy, 3)) * DECOR_CELL;
        let y = (cy + 0.15 + 0.7 * hash(cx, cy, 4)) * DECOR_CELL;
        let left = false;
        if (d.fly) {
          const a = t * 0.5 + hash(cx, cy, 5) * 6;
          x += Math.sin(a) * d.fly;
          y += Math.sin(a * 2) * d.fly * 0.25;
          left = Math.cos(a) < 0;
        } else if (this.world.obstacles.within(x - 24, y - 24, 48, 48).some((p) => near(p, x, y)))
          continue;
        if (!this.show(s, d.key, cx * 3 + cy, x, y, d.scale)) continue;
        s.setAlpha(0.8).setFlipX(left);
        n++;
      }
    for (; n < DECOR_POOL; n++) this.decor[n]?.setVisible(false);
  }

  private syncItems(): void {
    const enc = this.world.encounters;
    for (let k = 0; k < ITEM_CAPACITY; k++) {
      const s = this.items[k];
      const look = ITEM_FX[enc.itype[k] ?? Item.None];
      if (!s) continue;
      if (!look) {
        s.setVisible(false);
        continue;
      }
      const y = (enc.iy[k] ?? 0) - look.up + (look.up ? 0 : 10);
      this.show(s, look.key, k, enc.ix[k] ?? 0, y, look.scale);
      s.setDepth(look.up ? 7 : 5);
    }
  }

  private syncShrine(): void {
    const w = this.world;
    const enc = w.encounters;
    const on = enc.shrineState !== "none";
    if (this.shrineOn && !on && enc.lastShrineResult && !enc.lastShrineResult.includes("thất bại"))
      this.stage.onSelf("blessing", 0.9);
    this.shrineOn = on;
    if (!on) {
      this.shrine.setVisible(false);
      return;
    }
    const { shrineX: x, shrineY: y } = enc;
    // Trận pháp nằm trên mặt đất, dưới chân tu sĩ và yêu thú.
    if (enc.shrineState === "idle") this.show(this.shrine, SHRINE_WAIT, 0, x, y, 0.75);
    else if (enc.shrineKind === "stand") {
      const r = w.data.runRules.shrines.standRadius;
      this.show(this.shrine, SHRINE_STAND, 0, x, y, r / STAND_REACH);
    } else this.show(this.shrine, SHRINE_FIGHT, 0, x, y, 0.8);
  }

  private syncSelf(): void {
    const w = this.world;
    if (!this.arrived && this.stage.onSelf("respawn-beam", 0.8)) this.arrived = true;
    if (w.t > 3) this.arrived = true;
    if (w.dead && !this.fell) {
      this.fell = true;
      this.stage.once("disintegrate", w.px, w.py + 15, 0.9);
    }
    if (w.hp < this.hp && !w.dead) {
      const low = w.maxHp * LOW_HP;
      if (this.hp >= low && w.hp < low) this.stage.onSelf("health-bar-hit", 0.6)?.setData("up", 40);
      else if (this.hp - w.hp > w.maxHp * 0.04 && w.t >= this.nextHeart) {
        this.nextHeart = w.t + HEART_GAP_SEC;
        this.stage.onSelf("heart-lost", 0.6)?.setData("up", 34);
        this.stage.onSelf("hit-flash", 0.75)?.setAlpha(0.5);
      }
    }
    this.hp = w.hp;
  }

  /** Boss vừa bắt đầu tụ đòn: dấu chấm than trên đầu. */
  private syncWarn(): void {
    const w = this.world;
    const enc = w.encounters;
    let on = enc.moves.warning;
    for (let k = 0; k < TELEGRAPH_CAPACITY && !on; k++) on = (enc.tleft[k] ?? 0) > 0;
    const b = enc.bossIndex;
    if (on && !this.warned && b >= 0 && w.malive[b] && w.t >= this.nextWarn) {
      this.nextWarn = w.t + WARN_GAP_SEC;
      this.stage.once("exclamation", w.mx[b] ?? 0, (w.my[b] ?? 0) - w.monsterRadius(b), 0.7);
    }
    this.warned = on;
  }

  update(cam: Phaser.Cameras.Scene2D.Camera): void {
    this.syncMarks(cam);
    this.syncDecor(cam);
    this.syncItems();
    this.syncShrine();
    this.syncSelf();
    this.syncWarn();
  }

  /** Yêu thú i vừa hiện ra. */
  born(i: number): void {
    const w = this.world;
    const type = w.monsterTypes[w.mtype[i] ?? 0];
    if (!type || type.tier === "normal" || w.encounters.moves.isFake(i)) return;
    const x = w.mx[i] ?? 0;
    const y = (w.my[i] ?? 0) + type.radius;
    if (type.tier === "elite")
      this.stage.once(w.zone.element === "moc" ? "egg-hatch" : "spawn-portal", x, y, 0.8);
    else {
      this.stage.once("summon-rise", x, y, 1.1);
      this.stage.once("scanner", x, y, 1);
    }
  }

  /** Yêu thú i vừa chết; mtype và mburnSec còn giữ tới khi ô được dùng lại. */
  died(i: number, x: number, y: number): void {
    const w = this.world;
    const type = w.monsterTypes[w.mtype[i] ?? 0];
    if (!type || type.tier === "normal" || w.encounters.moves.isFake(i)) return;
    const foot = y + type.radius;
    this.stage.once("coin-drop", x, foot, 0.8);
    if (type.tier === "elite") {
      const burning = (w.mburnSec[i] ?? 0) > 0;
      this.stage.once(burning ? "dissolve-burn" : "shatter-death", x, foot, 0.8);
      return;
    }
    this.stage.once("disintegrate", x, foot, 1.6);
    const v = this.scene.cameras.main.worldView;
    if (!this.calm)
      this.stage
        .once("impact-frame", v.centerX, v.centerY, Math.max(v.width / 300, v.height / 170))
        ?.setAlpha(0.45);
    [-90, 70, 0].forEach((dx, k) =>
      this.scene.time.delayedCall(300 + k * 450, () =>
        this.stage.once("firework-rocket", w.px + dx, w.py + 60, 0.8),
      ),
    );
  }

  /** Số bạo kích vừa nảy ra ở (x, y). */
  crit(x: number, y: number): void {
    const w = this.world;
    if (w.t < this.nextCrit) return;
    this.nextCrit = w.t + CRIT_GAP_SEC;
    this.stage.once(w.encounters.bossIndex >= 0 ? "crit-number" : "damage-number", x, y, 0.5);
  }
}

const near = (p: { x: number; y: number }, x: number, y: number) =>
  Math.hypot(p.x - x, p.y - y) < 50;
