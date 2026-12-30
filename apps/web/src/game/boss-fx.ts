import type { BossMoveId } from "@tt/shared";
import type * as Phaser from "phaser";
import { type LiveShape, SEASON_MOVES, Shape } from "./sim/boss-moves.ts";
import { slamFx } from "./sim/encounters.ts";
import type { World } from "./sim/world.ts";

/** Vẽ đòn riêng của boss. Chỉ đọc World; vùng đòn và cách né nằm ở sim/boss-moves.ts. */

/** Thay cho đòn nện của hệ giới đang đánh (`boss-dap-<hệ>`). */
const SLAM = "slam";

interface MoveLook {
  /** Nổ một lần phủ đúng vùng: tròn, quạt, vành. */
  blast?: string;
  /** Như `blast` cho vùng tròn to hơn 80 pixel. */
  big?: string;
  /** Chuỗi hình nổ nối tiếp dọc theo làn. */
  row?: { key: string; step: number };
  /** Hình chạy dọc làn lúc nổ. */
  charge?: string;
  /** Vật bay, vật xoay quanh boss. */
  body?: { key: string; scale: number; tint?: number };
  /** Hình phủ vùng suốt lúc còn tác dụng. */
  field?: string;
  /** Vật mọc lên từ đất rồi đứng đó tới lúc hết tác dụng. */
  stand?: string;
  /** Hình xếp dọc theo vành hoặc bức tường. */
  tile?: { key: string; step: number; turn: boolean };
  /** Tia sáng quét. */
  beam?: boolean;
  /** Xoáy hút về tâm trong lúc báo trước. */
  suck?: boolean;
  /** Màn hình rung bao nhiêu pixel lúc nổ. */
  shake: number;
}

const LOOKS: Readonly<Record<BossMoveId, MoveLook>> = {
  "re-dam": { blast: "boss-re", shake: 3 },
  "mam-cay": { shake: 0 },
  "phun-doc": { blast: "boss-phun-doc", field: "boss-dam-doc", shake: 3 },
  "xoay-doc": { field: "boss-phun-doc", shake: 2 },
  "lao-lua": { row: { key: "boss-lua", step: 38 }, stand: "boss-lua", shake: 5 },
  "chu-thap": { row: { key: "boss-lua", step: 40 }, shake: 5 },
  "gai-bang": { body: { key: "ice-lance", scale: 1 }, shake: 2 },
  "vong-bang": { tile: { key: "boss-bang-hoan", step: 25, turn: false }, shake: 3 },
  "chem-nua-vong": { blast: "boss-ban-nguyet", shake: 7 },
  "quan-hon": { charge: "boss-quan-hon", shake: 4 },
  "nhay-bo": { blast: SLAM, shake: 8 },
  "vong-mau": { field: "boss-huyet-tran", shake: 4 },
  "vong-kiem": { body: { key: "boss-kiem", scale: 0.9 }, shake: 2 },
  "ban-co": { blast: "boss-kiem-roi", shake: 4 },
  "dan-loi": { blast: "boss-dap-loi", shake: 9 },
  "loi-cau": { body: { key: "boss-cau-loi", scale: 1 }, shake: 2 },
  "long-xuong": { stand: "boss-xuong", blast: "boss-dap-am", shake: 5 },
  "quy-hoi": { blast: "boss-dap-am", shake: 9 },
  "sau-lung": { blast: "boss-dap-hon-don", shake: 8 },
  "phan-than": { shake: 0 },
  "lan-suong": { blast: SLAM, shake: 8 },
  "quat-duoi": { blast: "boss-quat-duoi", shake: 7 },
  "long-lua": { blast: "boss-long-vu", shake: 3 },
  "niet-ban": { shake: 0 },
  "kim-quang": { beam: true, shake: 5 },
  "cuu-loi": { blast: "boss-loi-giang", big: "boss-dap-loi", shake: 4 },
  "sat-hong": { blast: "boss-song-am", shake: 10 },
  "loc-cat": { body: { key: "boss-loc", scale: 0.9 }, shake: 2 },
  "hut-loi": { blast: "boss-dap-hon-don", suck: true, shake: 10 },
  "muon-chieu": { shake: 0 },
  "nhat-thuc": { blast: "boss-nhat-thuc", shake: 9 },
  "luc-duc": { beam: true, shake: 5 },
  "phi-luan": { body: { key: "boss-banh-rang", scale: 0.85 }, shake: 2 },
  "ep-tuong": { tile: { key: "boss-tuong", step: 40, turn: true }, shake: 6 },
  "xuc-tu": { blast: "boss-xuc-tu", shake: 5 },
  "la-dao": { body: { key: "la-phong", scale: 0.8, tint: 0xfbbf24 }, shake: 2 },
  "tu-quy": { shake: 0 },
  "cuu-thu": { row: { key: "gai-da", step: 48 }, shake: 5 },
  "ap-mon": { row: { key: "dirt-explosion", step: 90 }, shake: 8 },
  "hai-ba": { tile: { key: "boss-song", step: 30, turn: true }, shake: 4 },
};
const EGG = "boss-trung";
const EGG_HATCH = "chan-hoa";

const keysOf = (id: BossMoveId): string[] => {
  const l = LOOKS[id];
  return [
    l.blast,
    l.big,
    l.row?.key,
    l.charge,
    l.body?.key,
    l.field,
    l.stand,
    l.tile?.key,
    ...(id === "tu-quy" ? SEASON_MOVES.flatMap(keysOf) : []),
    ...(id === "niet-ban" ? [EGG, EGG_HATCH] : []),
    ...(id === "sau-lung" ? ["khe-khong-gian"] : []),
  ].filter((k): k is string => !!k && k !== SLAM);
};

/** Hiệu ứng cần nạp cho boss đang (hoặc sắp) đánh. */
export function bossFxKeys(w: World): string[] {
  const boss =
    w.encounters.special ?? w.data.bosses.find((b) => b.id === w.zone.boss.id)?.special ?? null;
  if (!boss) return [];
  const all: BossMoveId[] =
    boss.ultimate === "muon-chieu" || boss.move === "muon-chieu"
      ? (Object.keys(LOOKS) as BossMoveId[])
      : [boss.move, boss.ultimate];
  return [slamFx(w.zone), ...all.flatMap(keysOf)];
}

/** Phần của RunScene mà lớp này cần. */
export interface BossStage {
  info(key: string): { fps: number; frames: number; reach?: number; loop: boolean } | undefined;
  origin(key: string): readonly [number, number];
  /** Phát một lần cho vừa bán kính; null khi hình chưa nạp xong. */
  once(
    key: string,
    x: number,
    y: number,
    radius: number,
    angle?: number,
  ): Phaser.GameObjects.Sprite | null;
}

const POOL = 220;
/** Đòn phủ mặt đất nằm dưới yêu thú và tu sĩ để không che chỗ đứng. */
const FLOOR_DEPTH = 7;
const AIR_DEPTH = 16;
const DANGER = 0xf87171;
/** Giây cuối của vùng báo trước: đỏ rực, viền trắng, báo sắp nổ. Không chớp tắt cho đỡ nhức mắt. */
const HOT_SEC = 0.18;
const TAU = Math.PI * 2;

export class BossFx {
  private readonly pool: Phaser.GameObjects.Image[];
  private used = 0;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private shakeUntil = 0;
  private shakeSize = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    private readonly stage: BossStage,
    atlas: string,
  ) {
    this.pool = Array.from({ length: POOL }, () =>
      scene.add.image(0, 0, atlas, "gem").setVisible(false),
    );
  }

  /** Rung màn hình `px` pixel. Rung nhẹ không cắt ngang rung mạnh đang chạy. */
  shake(px: number): void {
    if (this.calm || px <= 0) return;
    const now = this.scene.time.now;
    if (now < this.shakeUntil && px <= this.shakeSize) return;
    const ms = 120 + px * 22;
    this.shakeUntil = now + ms;
    this.shakeSize = px;
    const cam = this.scene.cameras.main;
    cam.shake(ms, px / Math.max(cam.width, cam.height), true);
  }

  update(g: Phaser.GameObjects.Graphics): void {
    this.used = 0;
    const moves = this.world.encounters.moves;
    for (const b of moves.blasts) this.blast(b);
    moves.blasts.length = 0;
    for (const s of moves.shapes) {
      if (!s.on || s.wait > 0) continue;
      if (s.fired) this.live(g, s);
      else this.warn(g, s);
    }
    this.drawBoss(g);
    for (let k = this.used; k < POOL; k++) this.pool[k]?.setVisible(false);
  }

  /** Lấy một hình trong kho, đặt đúng khung của hiệu ứng; null khi chưa nạp hoặc hết kho. */
  private put(
    key: string,
    x: number,
    y: number,
    scale: number,
    depth: number,
    frame?: number,
    angle?: number,
  ): Phaser.GameObjects.Image | null {
    const meta = this.stage.info(key);
    const s = this.pool[this.used];
    if (!meta || !s) return null;
    this.used++;
    const f = frame ?? Math.floor(this.world.t * meta.fps + this.used * 3) % meta.frames;
    const [ox, oy] = this.stage.origin(key);
    return s
      .setTexture(key, String(Math.min(meta.frames - 1, f)))
      .setOrigin(ox, oy)
      .setPosition(x, y)
      .setScale(scale)
      .setRotation(angle ?? 0)
      .setDepth(depth)
      .setAlpha(1)
      .clearTint()
      .setVisible(true);
  }

  /** Vùng đòn dạng hình học: tô và viền. */
  private zone(
    g: Phaser.GameObjects.Graphics,
    s: LiveShape,
    fill: number,
    alpha: number,
    line: number,
    grow = 1,
  ): void {
    if (s.kind === Shape.Circle) {
      g.fillStyle(fill, alpha).fillCircle(s.x, s.y, s.r * grow);
      g.lineStyle(2, fill, line).strokeCircle(s.x, s.y, s.r);
    } else if (s.kind === Shape.Ring) {
      const arc = (r: number, w: number, a: number) => {
        g.lineStyle(w, fill, a).beginPath();
        g.arc(s.x, s.y, Math.max(1, r), s.angle + s.gap, s.angle - s.gap + TAU);
        g.strokePath();
      };
      arc(s.r, s.half * 2, alpha);
      arc(s.r - s.half, 2, line);
      arc(s.r + s.half, 2, line);
    } else if (s.kind === Shape.Cone) {
      const slice = (r: number) => g.slice(s.x, s.y, r, s.angle - s.half, s.angle + s.half);
      g.fillStyle(fill, alpha);
      slice(s.r * grow).fillPath();
      g.lineStyle(2, fill, line);
      slice(s.r).strokePath();
    } else {
      g.fillStyle(fill, alpha).fillPoints(this.lane(s, s.half * grow), true);
      g.lineStyle(2, fill, line).strokePoints(this.lane(s, s.half), true);
    }
  }

  // fillPoints chỉ đọc x, y nên điểm thường là đủ.
  private lane(s: LiveShape, half: number): Phaser.Math.Vector2[] {
    const at = (along: number, across: number) => this.along(s, along, across);
    return [at(0, -half), at(s.r, -half), at(s.r, half), at(0, half)] as Phaser.Math.Vector2[];
  }

  private along(s: LiveShape, along: number, across: number): { x: number; y: number } {
    const [c, n] = [Math.cos(s.angle), Math.sin(s.angle)];
    return { x: s.x + c * along - n * across, y: s.y + n * along + c * across };
  }

  /** Báo trước: nền lan dần tới mép, sát lúc nổ thì rực lên. */
  private warn(g: Phaser.GameObjects.Graphics, s: LiveShape): void {
    const p = 1 - s.warn / Math.max(0.001, s.warnMax);
    const hot = s.warn < HOT_SEC;
    const flying = s.vx !== 0 || s.vy !== 0;
    if (flying && s.kind === Shape.Circle) {
      // Vật sắp bay: vạch chỉ hướng dài dần, vật hiện mờ ở đầu vạch.
      const v = Math.hypot(s.vx, s.vy) || 1;
      const len = 40 + 90 * p;
      const [ux, uy] = [s.vx / v, s.vy / v];
      g.lineStyle(5, DANGER, 0.2).lineBetween(s.x, s.y, s.x + ux * len, s.y + uy * len);
      g.lineStyle(2, hot ? 0xffffff : DANGER, 0.8);
      g.lineBetween(s.x, s.y, s.x + ux * len, s.y + uy * len);
      this.body(s)?.setAlpha(0.25 + 0.6 * p);
      return;
    }
    this.zone(g, s, hot ? 0xef4444 : DANGER, 0.08, 0.85);
    this.zone(g, s, hot ? 0xef4444 : DANGER, hot ? 0.45 : 0.12 + 0.2 * p, 0, p);
    if (hot) this.zone(g, s, 0xffffff, 0, 0.9);
    if (LOOKS[s.look].suck) this.swirl(g, s, p);
    if (s.orbit > 0) this.body(s)?.setAlpha(0.25 + 0.6 * p);
  }

  /** Cát bụi xoáy vào tâm: thấy ngay là đang bị hút. */
  private swirl(g: Phaser.GameObjects.Graphics, s: LiveShape, p: number): void {
    for (let n = 0; n < 9; n++) {
      const k = 1 - ((this.world.t * 1.1 + n / 9) % 1);
      const a = this.world.t * 2 + n * 2.4 + (1 - k) * 2.5;
      const r = s.r * 1.9 * k;
      g.lineStyle(3, n % 2 ? 0xf0abfc : 0xa78bfa, (0.25 + 0.6 * p) * (1 - k * 0.6)).beginPath();
      g.arc(s.x, s.y, r, a, a + 0.9);
      g.strokePath();
    }
  }

  private body(s: LiveShape): Phaser.GameObjects.Image | null {
    const look = LOOKS[s.look].body;
    if (!look) return null;
    const moving = s.vx !== 0 || s.vy !== 0;
    const upright = look.key === "boss-loc";
    const img = this.put(
      look.key,
      s.x,
      s.y + (upright ? s.r : 0),
      look.scale,
      AIR_DEPTH,
      undefined,
      moving && !upright ? Math.atan2(s.vy, s.vx) : 0,
    );
    if (look.tint) img?.setTint(look.tint);
    return img;
  }

  /** Vùng còn tác dụng sau khi nổ. */
  private live(g: Phaser.GameObjects.Graphics, s: LiveShape): void {
    const look = LOOKS[s.look];
    const fade = Math.min(1, s.live * 3);
    const age = s.liveMax - s.live;
    const moving = s.vx !== 0 || s.vy !== 0 || s.orbit > 0;
    if (look.beam) {
      this.beam(g, s, fade);
      return;
    }
    if (look.tile) {
      this.zone(g, s, s.color, 0.3 * fade, 0.25 * fade);
      if (s.kind === Shape.Ring) this.ringTiles(s, look.tile, fade);
      else this.wallTiles(s, look.tile, fade);
      return;
    }
    if (look.body && moving) {
      // Vệt mờ phía sau và viền vùng chạm, để biết chính xác chỗ nào trúng.
      const v = Math.hypot(s.vx, s.vy) || 1;
      if (s.orbit === 0)
        for (let n = 1; n <= 4; n++) {
          const back = (n * s.r * 0.7) / v;
          g.fillStyle(s.color, (0.2 - n * 0.04) * fade);
          g.fillCircle(s.x - s.vx * back, s.y - s.vy * back, s.r * (1 - n * 0.17));
        }
      g.fillStyle(s.color, 0.28 * fade).fillCircle(s.x, s.y, s.r);
      g.lineStyle(1, s.color, 0.8 * fade).strokeCircle(s.x, s.y, s.r);
      this.body(s)?.setAlpha(fade);
      return;
    }
    if (look.field) {
      const reach = this.stage.info(look.field)?.reach ?? s.r;
      const angle = s.kind === Shape.Cone ? s.angle : 0;
      const img = this.put(look.field, s.x, s.y, s.r / reach, FLOOR_DEPTH, undefined, angle);
      img?.setAlpha(fade * Math.min(1, 0.3 + age * 4) * 0.85);
      this.zone(g, s, s.color, 0.12 * fade, 0.8 * fade);
      return;
    }
    if (look.stand) {
      this.stand(look.stand, s, age);
      this.zone(g, s, s.color, 0.16 * fade, 0.5 * fade);
      return;
    }
    this.zone(g, s, s.color, 0.3 * fade, 0.8 * fade);
  }

  /** Mọc lên, đứng, rồi rút xuống lúc sắp hết: dùng các khung đầu, giữa và cuối của hình nổ. */
  private stand(key: string, s: LiveShape, age: number): void {
    const meta = this.stage.info(key);
    if (!meta) return;
    const up = Math.floor(meta.frames * 0.25);
    const down = Math.floor(meta.frames * 0.62);
    const grow = Math.floor(age * meta.fps);
    const melt = meta.frames - 1 - Math.floor(s.live * meta.fps);
    const hold = up + (Math.floor(this.world.t * 10 + s.x) % Math.max(1, down - up));
    const f = melt > down ? melt : grow < up ? grow : hold;
    this.put(key, s.x, s.y + s.r * 0.3, (s.r / (meta.reach ?? s.r)) * 1.2, FLOOR_DEPTH, f);
  }

  private ringTiles(s: LiveShape, tile: NonNullable<MoveLook["tile"]>, fade: number): void {
    const open = TAU - s.gap * 2;
    const n = Math.min(64, Math.max(6, Math.round((open * s.r) / tile.step)));
    const list = Array.from({ length: n }, (_, k) => s.angle + s.gap + ((k + 0.5) / n) * open);
    // Vẽ từ xa tới gần để mảnh phía dưới đè lên mảnh phía trên.
    list.sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const a of list)
      this.put(
        tile.key,
        s.x + Math.cos(a) * s.r,
        s.y + Math.sin(a) * s.r,
        1,
        AIR_DEPTH,
        undefined,
        tile.turn ? a : 0,
      )?.setAlpha(fade);
  }

  private wallTiles(s: LiveShape, tile: NonNullable<MoveLook["tile"]>, fade: number): void {
    for (let d = tile.step / 2; d < s.r; d += tile.step) {
      const at = this.along(s, d, 0);
      this.put(tile.key, at.x, at.y, 1, AIR_DEPTH, undefined, s.angle)?.setAlpha(fade);
    }
  }

  /** Tia sáng: quầng, thân, lõi trắng rung nhẹ, gốc tia chói. */
  private beam(g: Phaser.GameObjects.Graphics, s: LiveShape, fade: number): void {
    const flick = 1 + 0.12 * Math.sin(this.world.t * 40);
    const layer = (half: number, color: number, alpha: number) =>
      g.fillStyle(color, alpha * fade).fillPoints(this.lane(s, half), true);
    layer(s.half * 1.9, 0xf59e0b, 0.16);
    layer(s.half * 1.4 * flick, 0xfbbf24, 0.28);
    layer(s.half, 0xfde047, 0.7);
    layer(s.half * 0.45 * flick, 0xffffff, 0.95);
    // Đốm sáng chạy dọc tia cho thấy lực phóng ra.
    for (let n = 0; n < 7; n++) {
      const k = (this.world.t * 1.8 + n / 7) % 1;
      const at = this.along(s, k * s.r, Math.sin(n * 5 + this.world.t * 9) * s.half);
      g.fillStyle(0xfffbeb, 0.9 * fade * (1 - k)).fillRect(at.x - 2, at.y - 2, 4, 4);
    }
    g.fillStyle(0xfde047, 0.5 * fade).fillCircle(s.x, s.y, s.half * 2.2 * flick);
    g.fillStyle(0xffffff, 0.95 * fade).fillCircle(s.x, s.y, s.half * 1.2);
  }

  /** Khoảnh khắc nổ. */
  private blast(s: LiveShape): void {
    const look = LOOKS[s.look];
    this.shake(look.shake);
    if (look.row && s.kind === Shape.Rect) {
      const { key, step } = look.row;
      for (let d = step / 2, n = 0; d < s.r; d += step, n++) {
        const at = this.along(s, d, 0);
        this.scene.time.delayedCall(n * 28, () =>
          this.stage.once(key, at.x, at.y + s.half * 0.3, s.half * 1.15),
        );
      }
      return;
    }
    if (look.charge) {
      this.charge(look.charge, s);
      return;
    }
    // Vùng tròn còn đọng lại đã có `field` hoặc `stand` lo.
    if (!look.blast || (s.kind === Shape.Circle && s.live > 0)) return;
    const key = look.big && s.r > 80 ? look.big : look.blast;
    const name = key === SLAM ? slamFx(this.world.zone) : key;
    let [x, y, r] = [s.x, s.y, s.r];
    if (s.kind === Shape.Ring) r = s.r + s.half;
    else if (s.kind === Shape.Rect && s.look === "ban-co") {
      const at = this.along(s, s.r / 2, 0);
      [x, y, r] = [at.x, at.y, s.half];
    }
    this.stage.once(name, x, y, r, s.angle)?.setDepth(r > 60 ? FLOOR_DEPTH : AIR_DEPTH);
  }

  /** Đội quân hồn phóng hết làn trong chớp mắt, tan dần ở cuối. */
  private charge(key: string, s: LiveShape): void {
    for (const lag of [0, 150]) {
      const a = this.along(s, -lag, 0);
      const b = this.along(s, s.r - lag * 0.4, 0);
      const img = this.stage.once(key, a.x, a.y, 52, s.angle);
      if (!img) return;
      img.setDepth(AIR_DEPTH);
      this.scene.tweens.add({
        targets: img,
        x: b.x,
        y: b.y,
        duration: 420,
        ease: "Sine.easeIn",
      });
    }
  }

  /** Trên thân boss: tụ lực trước khi ra đòn, dây mầm cây, trứng Niết Bàn. */
  private drawBoss(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const enc = w.encounters;
    const moves = enc.moves;
    const b = enc.bossIndex;
    if (b < 0 || !w.malive[b]) return;
    const x = w.mx[b] ?? 0;
    const y = w.my[b] ?? 0;
    if (!moves.hidden && moves.eggLeft <= 0) {
      let p = 0;
      let color = 0xffffff;
      for (const s of moves.shapes)
        if (s.on && !s.fired && s.wait <= 0 && 1 - s.warn / s.warnMax > p) {
          p = 1 - s.warn / Math.max(0.001, s.warnMax);
          color = s.color;
        }
      if (p > 0) this.gather(g, x, y, w.monsterRadius(b), p, color);
    }
    for (const i of moves.sprouts) {
      const sx = w.mx[i] ?? 0;
      const sy = w.my[i] ?? 0;
      // Nhựa sống chảy từ mầm về boss.
      g.lineStyle(5, 0x166534, 0.5).lineBetween(sx, sy, x, y);
      g.lineStyle(2, 0x4ade80, 0.7).lineBetween(sx, sy, x, y);
      for (let n = 0; n < 4; n++) {
        const k = (w.t * 0.8 + n / 4) % 1;
        g.fillStyle(0xdcfce7, 0.95).fillCircle(sx + (x - sx) * k, sy + (y - sy) * k, 3);
      }
      g.lineStyle(2, 0x4ade80, 0.9).strokeCircle(sx, sy, 16);
    }
    if (moves.eggLeft > 0) {
      const r = w.monsterRadius(b) + 26;
      const shell = this.put(EGG, x, y + r * 0.6, r / 30, AIR_DEPTH);
      if (!shell) g.fillStyle(0xfb923c, 0.35).fillEllipse(x, y, r * 1.8, r * 2.3);
      const top = y - r * 1.5 - 10;
      g.fillStyle(0x0e1014, 0.8).fillRect(x - 30, top, 60, 6);
      g.fillStyle(0xfde047, 1).fillRect(x - 29, top + 1, 58 * moves.eggBroken, 4);
    }
  }

  /** Linh khí hút về thân boss, càng sát lúc ra đòn càng dày. */
  private gather(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    r: number,
    p: number,
    color: number,
  ): void {
    const t = this.world.t;
    g.fillStyle(color, 0.1 + 0.2 * p).fillCircle(x, y, r + 8 + 4 * Math.sin(t * 20));
    for (let n = 0; n < 14; n++) {
      const k = 1 - ((t * 1.6 + n * 0.37) % 1);
      const a = n * 2.399;
      const d = r + 60 * k;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      g.lineStyle(2, n % 3 ? color : 0xffffff, (1 - k) * (0.35 + 0.65 * p));
      g.lineBetween(x + c * d, y + s * d, x + c * (d + 14), y + s * (d + 14));
    }
  }
}
