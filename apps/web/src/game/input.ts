import * as Phaser from "phaser";

const RADIUS = 56;

/**
 * Hướng di chuyển từ bàn phím (WASD, phím mũi tên) và joystick ảo: chạm ở đâu thì gốc joystick
 * đặt ở đó, kéo tay để đi. Trả về vector độ dài tối đa 1.
 */
export class MoveInput {
  x = 0;
  y = 0;
  private keys: Record<
    "w" | "a" | "s" | "d" | "up" | "down" | "left" | "right",
    Phaser.Input.Keyboard.Key
  > | null;
  private pointerId = -1;
  private ox = 0;
  private oy = 0;
  private jx = 0;
  private jy = 0;
  private readonly gfx: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    this.keys = kb
      ? (kb.addKeys({
          w: Phaser.Input.Keyboard.KeyCodes.W,
          a: Phaser.Input.Keyboard.KeyCodes.A,
          s: Phaser.Input.Keyboard.KeyCodes.S,
          d: Phaser.Input.Keyboard.KeyCodes.D,
          up: Phaser.Input.Keyboard.KeyCodes.UP,
          down: Phaser.Input.Keyboard.KeyCodes.DOWN,
          left: Phaser.Input.Keyboard.KeyCodes.LEFT,
          right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        }) as MoveInput["keys"])
      : null;
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(1000);

    scene.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (this.pointerId !== -1) return;
      this.pointerId = p.id;
      this.ox = p.x;
      this.oy = p.y;
      this.jx = 0;
      this.jy = 0;
    });
    scene.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointerId) return;
      let dx = p.x - this.ox;
      let dy = p.y - this.oy;
      const d = Math.hypot(dx, dy);
      if (d > RADIUS) {
        dx = (dx / d) * RADIUS;
        dy = (dy / d) * RADIUS;
      }
      this.jx = dx / RADIUS;
      this.jy = dy / RADIUS;
    });
    const release = (p: Phaser.Input.Pointer) => {
      if (p.id === this.pointerId) this.release();
    };
    scene.input.on("pointerup", release);
    scene.input.on("pointerupoutside", release);
  }

  /** Buông joystick. Màn đang dừng không nhận được lúc nhấc tay, nên phải buông khi dừng. */
  release(): void {
    this.pointerId = -1;
    this.jx = 0;
    this.jy = 0;
  }

  update(): void {
    const k = this.keys;
    let kx = 0;
    let ky = 0;
    if (k) {
      if (k.a.isDown || k.left.isDown) kx -= 1;
      if (k.d.isDown || k.right.isDown) kx += 1;
      if (k.w.isDown || k.up.isDown) ky -= 1;
      if (k.s.isDown || k.down.isDown) ky += 1;
    }
    if (kx !== 0 || ky !== 0) {
      const d = Math.hypot(kx, ky);
      this.x = kx / d;
      this.y = ky / d;
    } else {
      this.x = this.jx;
      this.y = this.jy;
    }

    this.gfx.clear();
    if (this.pointerId !== -1) {
      this.gfx.lineStyle(2, 0xedeae2, 0.35).strokeCircle(this.ox, this.oy, RADIUS);
      this.gfx
        .fillStyle(0x4fd1a1, 0.6)
        .fillCircle(this.ox + this.jx * RADIUS, this.oy + this.jy * RADIUS, 14);
    }
  }
}
