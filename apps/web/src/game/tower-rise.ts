import { TOWER } from "@tt/shared";
import type * as Phaser from "phaser";

/** Dưới bảng của trang web, trên mọi thứ trong trận. */
const DEPTH = 940;
const SLAB = 120;
const STREAKS = 18;
/** Phần đầu và cuối để màn tối dần rồi sáng dần; ở giữa che kín nên đổi phòng không bị thấy. */
const FADE = 0.3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * Hoạt ảnh bay lên tầng kế: tu sĩ đứng trong cột sáng, thân tháp trôi xuống. Vẽ thẳng từ giờ trong
 * mô phỏng nên tạm dừng thì đứng hình, và chơi lại từ nhật ký vẫn khớp.
 */
export class TowerRise {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly hero: Phaser.GameObjects.Image;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private shown = false;

  constructor(
    scene: Phaser.Scene,
    private readonly doll: Phaser.GameObjects.Sprite,
  ) {
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.hero = scene.add
      .image(0, 0, doll.texture.key, doll.frame.name)
      .setScrollFactor(0)
      .setDepth(DEPTH + 1)
      .setVisible(false);
  }

  /** `left` là số giây còn bay; `floors` là số tầng bay qua một lượt, càng nhiều càng nhanh. */
  update(left: number, floors: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const g = this.gfx;
    if (left <= 0) {
      if (this.shown) {
        g.clear();
        this.hero.setVisible(false);
        this.shown = false;
      }
      return;
    }
    this.shown = true;
    const p = Math.min(1, Math.max(0, 1 - left / TOWER.riseSec));
    const cover = Math.min(1, p / FADE, (1 - p) / FADE);
    const { width: w, height: h } = cam;
    const cx = w / 2;
    // Nhanh dần rồi chậm dần, như bay lên rồi đáp xuống.
    const travel = this.calm ? 0 : p * p * (3 - 2 * p) * h * (1.6 + 0.7 * floors);
    g.clear();
    g.fillStyle(0x0a0e18, cover).fillRect(0, 0, w, h);

    // Hai vách tháp với cửa sổ sáng, từng sàn đá trôi xuống.
    const wall = Math.max(34, w * 0.16);
    const shift = travel % SLAB;
    g.fillStyle(0x1a2234, cover)
      .fillRect(0, 0, wall, h)
      .fillRect(w - wall, 0, wall, h);
    for (let y = shift - SLAB; y < h; y += SLAB) {
      g.fillStyle(0x2b3650, cover).fillRect(0, y, w, 12);
      g.fillStyle(0x4a5a80, cover).fillRect(0, y, w, 3);
      g.fillStyle(0xf3d98b, cover * 0.8);
      for (const x of [wall / 2 - 6, w - wall / 2 - 6]) g.fillRect(x, y + 46, 12, 24);
      g.fillStyle(0x0a0e18, cover);
      for (const x of [wall / 2 - 1, w - wall / 2 - 1]) g.fillRect(x, y + 46, 2, 24);
    }
    // Lỗ thông giữa các sàn là đường bay lên.
    const beam = mix(46, 64, Math.sin(p * Math.PI));
    g.fillStyle(0x131a2b, cover).fillRect(cx - beam, 0, beam * 2, h);
    for (let k = 4; k > 0; k--)
      g.fillStyle(0xffe9a8, cover * 0.09).fillRect(cx - (beam * k) / 4, 0, (beam * k) / 2, h);
    for (let i = 0; i < STREAKS && !this.calm; i++) {
      const a = (i * 0.618034) % 1;
      const len = 26 + ((i * 37) % 40);
      const y = ((travel * (1.6 + a) + i * 97) % (h + len * 2)) - len;
      g.fillStyle(i % 3 ? 0xffe9a8 : 0xffffff, cover * 0.55);
      g.fillRect(Math.round(cx - beam + a * beam * 2), y, 2, len);
    }
    // Hình tu sĩ đứng đúng chỗ đang đứng trong trận nên lúc sáng lại không bị giật.
    const d = this.doll;
    this.hero
      .setTexture(d.texture.key, d.frame.name)
      .setDisplayOrigin(d.displayOriginX, d.displayOriginY)
      .setFlipX(d.flipX)
      .setPosition(d.x - cam.scrollX, d.y - cam.scrollY - Math.sin(p * Math.PI) * 14)
      .setAlpha(cover)
      .setVisible(true);
  }
}
