import * as Phaser from "phaser";
import { PET_FRAME, PET_LOOKS, PET_SHEET, petFrame } from "./pet-anim.ts";
import { type PetInput, PetMotion } from "./pet-motion.ts";

const GHOSTS = 3;
const GHOST_SEC = 0.2;
/** Mỗi bóng mờ cách nhau ít nhất ngần này pixel. */
const GHOST_GAP = 9;
const FOOT = 14;

export interface PetFx {
  /** Vuốt, cắn đúng lúc vồ tới; `angle` là hướng đánh. */
  strike(x: number, y: number, angle: number): void;
  land(x: number, y: number): void;
  warp(x: number, y: number): void;
}

/** Hình một con linh sủng hoặc linh thú: thân có động tác, bóng dưới đất, vệt mờ khi lao. */
export class PetView {
  readonly motion: PetMotion;
  private readonly body: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly ghosts: Phaser.GameObjects.Image[] = [];
  private readonly ghostLife: number[] = [];
  private ghostNext = 0;
  private gx = 0;
  private gy = 0;

  constructor(
    scene: Phaser.Scene,
    readonly key: string,
    phase: number,
    tint: number,
    private readonly fx: PetFx | null,
  ) {
    this.motion = new PetMotion(PET_LOOKS[key]?.kind ?? "beast", phase);
    this.shadow = scene.add.ellipse(0, 0, 22, 8, 0x000000, 0.4).setDepth(8);
    const image = (depth: number) =>
      scene.add
        .image(0, 0, PET_SHEET, petFrame(key, "idle", 0))
        .setDisplayOrigin(PET_FRAME.ox + 16, PET_FRAME.oy + 16)
        .setDepth(depth);
    for (let i = 0; i < GHOSTS; i++) {
      this.ghosts.push(
        image(17).setTint(tint).setTintMode(Phaser.TintModes.FILL).setVisible(false),
      );
      this.ghostLife.push(0);
    }
    this.body = image(18);
  }

  /** Nhuộm màu thân, dùng cho linh thú của tu sĩ đeo vũ khí truyền thuyết. */
  dye(tint: number): this {
    this.body.setTint(tint);
    return this;
  }

  update(dt: number, p: PetInput): void {
    const m = this.motion;
    const from = { x: m.x, y: m.y };
    m.update(dt, p);
    if (m.warped) {
      this.fx?.warp(from.x, from.y);
      this.fx?.warp(m.x, m.y);
    }
    if (m.struck) this.fx?.strike(m.x + Math.cos(m.aim) * 14, m.y + Math.sin(m.aim) * 14, m.aim);
    if (m.landed) this.fx?.land(m.x, m.y + FOOT);

    this.body.setFrame(petFrame(this.key, m.action, m.frame)).setFlipX(m.right);
    this.place(this.body);
    this.body.setVisible(true);
    const high = Math.max(0.55, 1 - m.lift / 45);
    this.shadow
      .setPosition(m.x, m.y + FOOT)
      .setScale(high * m.sx, high)
      .setVisible(true);
    this.trail(dt);
  }

  /** Bỏ hẳn; dùng khi linh thú đổi loại hoặc hết trận. */
  destroy(): void {
    for (const o of [this.body, this.shadow, ...this.ghosts]) o.destroy();
  }

  private place(s: Phaser.GameObjects.Image): void {
    const m = this.motion;
    s.setScale(m.sx, m.sy).setRotation(m.rot);
    // Co giãn quanh chân chứ không quanh tâm hình.
    s.setPosition(m.x, m.y - m.lift + 16 * (1 - m.sy));
  }

  private trail(dt: number): void {
    const m = this.motion;
    if (m.dashing && Math.hypot(m.x - this.gx, m.y - this.gy) >= GHOST_GAP) {
      const g = this.ghosts[this.ghostNext];
      if (g) {
        this.place(g);
        g.setFrame(this.body.frame.name).setFlipX(m.right).setVisible(true);
        this.ghostLife[this.ghostNext] = GHOST_SEC;
      }
      this.ghostNext = (this.ghostNext + 1) % GHOSTS;
      [this.gx, this.gy] = [m.x, m.y];
    }
    this.ghosts.forEach((g, i) => {
      const left = (this.ghostLife[i] ?? 0) - dt;
      this.ghostLife[i] = left;
      if (left <= 0) g.setVisible(false);
      else g.setAlpha((left / GHOST_SEC) * 0.5);
    });
  }
}
