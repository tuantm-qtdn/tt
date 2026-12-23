import { GAME_DATA } from "@tt/shared";
import * as Phaser from "phaser";
import { makeTextures } from "./art.ts";
import type { HudSnapshot, RunBridge } from "./bridge.ts";
import { MoveInput } from "./input.ts";
import { GEM_CAPACITY, World, type RunStart } from "./sim/world.ts";

const STEP = GAME_DATA.runRules.fixedStep;
/** Máy chậm thì bỏ bớt, không cố đuổi kịp (tránh vòng xoáy càng chậm càng nhiều bước). */
const MAX_STEPS_PER_FRAME = 5;
const HUD_EVERY_MS = 100;

/** Vẽ World bằng Phaser. Mọi sprite tạo sẵn một lần; mỗi frame chỉ đổi vị trí và ẩn hiện. */
export class RunScene extends Phaser.Scene {
  private world!: World;
  private input2!: MoveInput;
  private player!: Phaser.GameObjects.Image;
  private ground!: Phaser.GameObjects.TileSprite;
  private monsterSprites: Phaser.GameObjects.Image[] = [];
  private monsterTex!: Int16Array;
  private gemSprites: Phaser.GameObjects.Image[] = [];
  private acc = 0;
  private hudAt = 0;
  private speed = 1;
  private god = false;
  private readonly hud: HudSnapshot = {
    t: 0,
    duration: 0,
    hp: 0,
    maxHp: 0,
    level: 1,
    xp: 0,
    xpNext: 1,
    kills: 0,
    alive: 0,
    gems: 0,
    fps: 0,
    dead: false,
    timeUp: false,
    paused: false,
  };

  constructor(
    private readonly start: Omit<RunStart, "viewW" | "viewH">,
    private readonly bridge: RunBridge,
  ) {
    super("run");
  }

  create(): void {
    makeTextures(this);
    const cam = this.cameras.main;
    this.world = new World({ ...this.start, viewW: cam.width, viewH: cam.height });
    const w = this.world;

    this.ground = this.add
      .tileSprite(0, 0, cam.width, cam.height, "ground")
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-10);

    const types = w.monsterTypes;
    this.monsterTex = new Int16Array(w.capacity).fill(-1);
    for (let i = 0; i < w.capacity; i++) {
      this.monsterSprites.push(
        this.add
          .image(0, 0, types[0]?.id ?? "gem")
          .setVisible(false)
          .setDepth(10),
      );
    }
    for (let g = 0; g < GEM_CAPACITY; g++) {
      this.gemSprites.push(this.add.image(0, 0, "gem").setVisible(false).setDepth(5));
    }
    this.player = this.add.image(0, 0, "player").setDepth(20);
    cam.startFollow(this.player, true);

    this.input2 = new MoveInput(this);

    this.bridge.commands = {
      pause: () => this.setPaused(true),
      resume: () => this.setPaused(false),
      dev: {
        fill: (n) => w.fillTo(n),
        killAround: (r) => w.killWithin(r),
        setGodMode: (on) => {
          this.god = on;
        },
        setSpeed: (s) => {
          this.speed = Math.max(1, Math.floor(s));
        },
      },
    };

    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.ground.setSize(size.width, size.height);
    });
    this.events.once("shutdown", () => {
      this.bridge.commands = null;
    });
  }

  private setPaused(on: boolean): void {
    this.hud.paused = on;
    if (on) this.scene.pause();
    else this.scene.resume();
    this.bridge.emitHud(this.hud);
  }

  override update(time: number, delta: number): void {
    const w = this.world;
    this.input2.update();

    this.acc += Math.min(delta, 250) / 1000;
    let steps = 0;
    const max = MAX_STEPS_PER_FRAME * this.speed;
    while (this.acc >= STEP && steps < max) {
      for (let s = 0; s < this.speed; s++) {
        w.step(STEP, this.input2.x, this.input2.y);
        if (this.god) w.hp = w.maxHp;
      }
      this.acc -= STEP;
      steps += this.speed;
    }
    if (steps >= max) this.acc = 0;
    // T08 mở bảng chọn thần thông; tạm thời bỏ qua các lần lên cấp.
    w.pendingLevelUps = 0;

    this.sync();

    if (time - this.hudAt >= HUD_EVERY_MS || w.dead) {
      this.hudAt = time;
      const h = this.hud;
      h.t = w.t;
      h.duration = w.zone.durationSec;
      h.hp = w.hp;
      h.maxHp = w.maxHp;
      h.level = w.level;
      h.xp = w.xp;
      h.xpNext = w.xpToNext;
      h.kills = w.kills;
      h.alive = w.alive;
      h.gems = w.gems;
      h.fps = this.game.loop.actualFps;
      h.dead = w.dead;
      h.timeUp = w.timeUp;
      this.bridge.emitHud(h);
    }
  }

  private sync(): void {
    const w = this.world;
    this.player.setPosition(w.px, w.py).setFlipX(w.facing < 0);
    this.player.setAlpha(w.invuln > 0 && Math.floor(w.t * 20) % 2 === 0 ? 0.5 : 1);
    const cam = this.cameras.main;
    this.ground.setTilePosition(cam.scrollX, cam.scrollY);

    const types = w.monsterTypes;
    for (let i = 0; i < w.capacity; i++) {
      const s = this.monsterSprites[i];
      if (!s) continue;
      if (w.malive[i]) {
        const type = w.mtype[i] ?? 0;
        if (this.monsterTex[i] !== type) {
          s.setTexture(types[type]?.id ?? "gem");
          this.monsterTex[i] = type;
        }
        s.setPosition(w.mx[i] ?? 0, w.my[i] ?? 0);
        s.setFlipX(w.mflip[i] === 1);
        if (!s.visible) s.setVisible(true);
      } else if (s.visible) {
        s.setVisible(false);
      }
    }
    for (let g = 0; g < GEM_CAPACITY; g++) {
      const s = this.gemSprites[g];
      if (!s) continue;
      if (w.gstate[g]) {
        s.setPosition(w.gx[g] ?? 0, w.gy[g] ?? 0);
        if (!s.visible) s.setVisible(true);
      } else if (s.visible) {
        s.setVisible(false);
      }
    }
  }
}
