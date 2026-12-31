import type * as Phaser from "phaser";

/** Không khí của giới: hoa rơi, sương, tàn lửa, tuyết, mưa, dông, sao băng, bụi cát. */
export type AmbienceKind =
  | "petals"
  | "fog"
  | "embers"
  | "snow"
  | "rain"
  | "storm"
  | "stars"
  | "dust"
  | "bubbles"
  | "motes"
  | "leaves";

interface Look {
  count: number;
  /** Vận tốc, pixel mỗi giây. */
  vx: number;
  vy: number;
  /** Biên độ đung đưa ngang, pixel. */
  sway: number;
  w: number;
  h: number;
  colors: readonly number[];
  alpha: number;
}

const LOOKS: Readonly<Record<AmbienceKind, Look>> = {
  petals: {
    count: 16,
    vx: -14,
    vy: 22,
    sway: 10,
    w: 3,
    h: 2,
    colors: [0xf9c6d7, 0xe88fb0, 0xffe3ec],
    alpha: 0.75,
  },
  fog: { count: 7, vx: 9, vy: 0, sway: 0, w: 190, h: 60, colors: [0xb8c4c0], alpha: 0.012 },
  embers: {
    count: 26,
    vx: 6,
    vy: -30,
    sway: 6,
    w: 2,
    h: 2,
    colors: [0xffb347, 0xf26a1b, 0xffe08a],
    alpha: 0.8,
  },
  snow: {
    count: 36,
    vx: -8,
    vy: 32,
    sway: 7,
    w: 2,
    h: 2,
    colors: [0xffffff, 0xcfe6f5],
    alpha: 0.75,
  },
  rain: {
    count: 34,
    vx: -50,
    vy: 330,
    sway: 0,
    w: 1,
    h: 9,
    colors: [0xc2505a, 0x8f3340],
    alpha: 0.5,
  },
  storm: {
    count: 40,
    vx: -90,
    vy: 400,
    sway: 0,
    w: 1,
    h: 10,
    colors: [0x8fc7e8, 0x5d8fb8],
    alpha: 0.5,
  },
  dust: {
    count: 34,
    vx: 130,
    vy: 12,
    sway: 5,
    w: 3,
    h: 1,
    colors: [0xe8c98a, 0xb8925a],
    alpha: 0.45,
  },
  bubbles: {
    count: 24,
    vx: 4,
    vy: -26,
    sway: 9,
    w: 3,
    h: 3,
    colors: [0xbae6fd, 0x7dd3fc],
    alpha: 0.55,
  },
  motes: {
    count: 24,
    vx: 5,
    vy: -12,
    sway: 12,
    w: 2,
    h: 2,
    colors: [0xfef3c7, 0xfde68a],
    alpha: 0.8,
  },
  leaves: {
    count: 20,
    vx: 26,
    vy: 26,
    sway: 16,
    w: 4,
    h: 2,
    colors: [0xf59e0b, 0xd9601a, 0xfcd34d],
    alpha: 0.8,
  },
  stars: {
    count: 12,
    vx: -120,
    vy: 70,
    sway: 0,
    w: 2,
    h: 2,
    colors: [0xd8c4ff, 0x9fd8ff, 0xffffff],
    alpha: 0.7,
  },
};

const FLASH_SEC = 0.18;
const FOG_LAYERS = 8;
/** Phần dư luôn dương, để hạt ra khỏi mép này thì vào lại mép kia. */
const wrap = (v: number, size: number) => ((v % size) + size) % size;

/**
 * Lớp hạt mỏng phủ khung nhìn. Vị trí mỗi hạt tính thẳng từ thời gian và camera nên không giữ
 * trạng thái, và chỉ dùng một Graphics để không thêm vật thể vào màn 400 yêu thú.
 */
export class Ambience {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private readonly look: Look;

  constructor(
    scene: Phaser.Scene,
    private readonly kind: AmbienceKind,
  ) {
    this.look = LOOKS[kind];
    this.gfx = scene.add.graphics().setScrollFactor(0).setDepth(800);
  }

  clear(): void {
    this.gfx.clear();
  }

  destroy(): void {
    this.gfx.destroy();
  }

  /** `t` là giờ trận, nên tạm dừng hoặc chọn thần thông thì hạt cũng đứng yên. */
  update(t: number, cam: Phaser.Cameras.Scene2D.Camera): void {
    const { count, vx, vy, sway, w, h, colors, alpha } = this.look;
    const g = this.gfx;
    // Nới khung để hạt to (sương) không hiện ra đột ngột ở mép.
    const spanX = cam.width + w * 2;
    const spanY = cam.height + h * 2;
    g.clear();
    for (let i = 0; i < count; i++) {
      // Dãy tỉ lệ vàng rải đều các hạt; mỗi hạt nhanh chậm khác nhau một chút.
      const a = (i * 0.618034) % 1;
      const b = (i * 0.754878) % 1;
      const speed = 0.7 + b * 0.6;
      const drift = sway * Math.sin(t * (0.8 + a) + i);
      const x = wrap(a * spanX + vx * speed * t + drift - cam.scrollX, spanX) - w;
      const y = wrap(b * spanY + vy * speed * t - cam.scrollY, spanY) - h;
      g.fillStyle(colors[i % colors.length] ?? 0xffffff, alpha);
      if (this.kind === "fog") {
        // Nhiều lớp mờ chồng nhau để mép sương tan dần.
        for (let k = FOG_LAYERS; k > 0; k--) {
          g.fillEllipse(x, y, (w * 2 * k) / FOG_LAYERS, (h * 2 * k) / FOG_LAYERS);
        }
      } else {
        g.fillRect(Math.round(x), Math.round(y), w, h);
        if (this.kind === "stars") {
          g.fillStyle(colors[i % colors.length] ?? 0xffffff, alpha * 0.35);
          for (let k = 1; k <= 5; k++)
            g.fillRect(Math.round(x) + k * 3, Math.round(y) - k * 2, 2, 1);
        }
      }
    }
    if (this.kind === "storm") {
      // Chớp mờ cách nhau 7 giây: đủ thấy, không chói và không che đòn của boss.
      const since = t % 7;
      if (t > 7 && since < FLASH_SEC) {
        g.fillStyle(0xbfe3ff, 0.14 * (1 - since / FLASH_SEC)).fillRect(0, 0, cam.width, cam.height);
      }
    }
  }
}
