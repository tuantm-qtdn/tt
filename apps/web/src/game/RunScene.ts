import {
  skillSlot,
  auraById,
  FX_MANIFEST,
  fusionHint,
  GAME_DATA,
  ELEMENTS,
  type ElementId,
  ROOT_AWAKENING,
  type GameData,
  type Look,
  maxLevelOf,
  outfitsOf,
  outfitWith,
  PLAIN_LOOK,
  type ZoneMechanic,
  combatElement,
  TOWER,
  towerZone,
} from "@tt/shared";
import * as Phaser from "phaser";
import { audio } from "../audio/audio.ts";
import { Ambience, type AmbienceKind } from "./ambience.ts";
import { BossFx, bossFxKeys } from "./boss-fx.ts";
import { DIGIT_CELL, drawFog, drawVignette, FOG_HOLE, makeDigits } from "./art.ts";
import { skillEffect } from "./skill-info.ts";
import { skillOrigin } from "./skill-origin.ts";
import type { HudSnapshot, LevelUpView, RunBridge } from "./bridge.ts";
import { DOLL_ACTIONS, DOLL_FRAME, type DollAction, dollAnim, dollFrames } from "./doll-anim.ts";
import {
  AURA_IN_RUN,
  lookSheet,
  phantomTexture,
  trailTexture,
  WING,
  wingTexture,
} from "./outfit-art.ts";
import { PET_FRAME, PET_LOOKS, PET_SHEET } from "./pet-anim.ts";
import { PetView } from "./pet-view.ts";
import { type Gait, gaitAt, gaitOf, type Motion } from "./gaits.ts";
import { ALCHEMY_SHEET, HERB_BAG, SMALL_SHEET } from "./icon-sheets.ts";
import { MoveInput } from "./input.ts";
import {
  AREA_CAPACITY,
  LINK_CAPACITY,
  LINK_SEC,
  Mode,
  PROJECTILE_CAPACITY,
  Shape,
  SUMMON_CAPACITY,
} from "./sim/arsenal.ts";
import { Item, ITEM_CAPACITY, SHRINE_LABEL, TELEGRAPH_CAPACITY } from "./sim/encounters.ts";
import { FORTUNE_TEXT, type FortuneKind } from "./sim/fortunes.ts";
import { LANE_FLY_SEC } from "./sim/hazards.ts";
import { Cmd, quantize, type Recorder, type RunLog } from "./sim/replay.ts";
import { GEM_CAPACITY, type World } from "./sim/world.ts";
import {
  characterSprite,
  GROUNDS,
  groundTexture,
  spriteFacing,
  spriteScale,
} from "./sprite-manifest.ts";
import { TowerRise } from "./tower-rise.ts";
import { decorFx, EVENT_FX, markOf, WorldFx } from "./world-fx.ts";
import { ELEMENT_TINT, projectileTexture, skillTint, summonTexture } from "./visuals.ts";
import { assetUrl } from "../asset.ts";

const STEP = GAME_DATA.runRules.fixedStep;
/** Máy chậm thì bỏ bớt, không cố đuổi kịp (tránh vòng xoáy càng chậm càng nhiều bước). */
const MAX_STEPS_PER_FRAME = 5;
const HUD_EVERY_MS = 100;
const SAVE_EVERY_MS = 10_000;

export interface RunSceneOptions {
  /** Chỉ nạp nền của giới này. */
  zoneId: string;
  /** Chỉ nạp động tác của tu sĩ này. */
  characterId: string;
  /** Ngoại trang đang mặc; chỉ đổi hình. Bỏ trống là hình gốc. */
  look?: Look;
  /** Dựng World theo kích thước khung nhìn (trận mới) hoặc từ nhật ký (chơi tiếp). */
  prepare: (viewW: number, viewH: number) => { world: World; recorder: Recorder | null };
  /** Lưu nhật ký; chỉ có ở trận qua server. */
  persist?: (log: RunLog) => void;
  /** Trận có thưởng: cho thấy thảo dược rơi từ tinh anh và boss. */
  herbDrops?: boolean;
  /** Mở màn ở trạng thái tạm dừng (chơi tiếp sau khi mở lại app). */
  startPaused?: boolean;
}
const ONE_SHOT_POOL = 80;
const ONE_SHOT_DEPTH = 25;
const NUMBER_LIFE = 0.6;
const ATLAS = "sprites";
const HERB_TEXTURE = "alchemy";
const SMALL_TEXTURE = "small";
/** Qua tầng thì nhiều nhất chừng này Tháp ấn bay về, số thật ghi trên HUD. */
const SEAL_SPRITES = 6;
const FLASH_SEC = 0.08;
const BORN_SEC = 0.22;
const CORPSE_SEC = 0.28;
const CORPSE_POOL = 64;
/** Yêu thú cách tu sĩ chừng này (cộng bán kính) thì chồm tới. */
const LUNGE_RANGE = 26;
const LUNGE_PX = 5;
const HURT_SEC = 0.2;
/** Mất máu liên tục (độc, dung nham) thì lâu lâu mới giật mình một lần. */
const HURT_GAP_SEC = 0.8;
const FALL_SEC = 0.4;
/** Pháp tướng hiện lên rồi tan trong chừng này giây mỗi lần vũ khí truyền thuyết ra chiêu. */
const PHANTOM_SEC = 1.4;
/** Hào quang trải dưới chân (FxEntry.steady): giữ chừng này giây sau đòn cuối rồi mờ dần. */
const STEADY_HOLD_SEC = 0.8;
const STEADY_FADE_SEC = 0.4;
const STEADY_ALPHA = 0.9;
/** Bán kính hào quang quanh tu sĩ. */
const AURA_RADIUS = 26;
/** Đi chừng này pixel thì để lại một dấu chân, dấu tan sau STEP_SEC giây. */
const STEP_GAP = 20;
const STEP_SEC = 0.9;
/** Số dấu cùng lúc: đủ cho tốc độ chạy nhanh nhất mà dấu cũ đã mờ hẳn. */
const STEP_POOL = 14;
/** Cuối trận thần thông nổ liên tục; giãn ra để tay không vung như giật. */
const ATTACK_GAP_SEC = 0.45;
/** Mỗi ô đất cạnh này có tối đa một đạo cụ nền. */
/** Khung nhìn trượt chừng này pixel thì đặt lại đạo cụ; `within` đã nới sẵn một ô 150. */
const PROP_SYNC = 60;
const PROP_POOL = 64;

/**
 * Hiệu ứng mọi trận đều nạp. Hiệu ứng của thần thông nạp khi tu sĩ có chiêu đó hoặc khi nó hiện trên
 * bảng lên cấp, nên thêm bao nhiêu thần thông cũng không làm vào trận chậm hơn.
 */
const COMMON_FX = ["hit-spark", "poof", "potion", "fire-burst", "level-up", "divine-shield"];

/** Hiệu ứng linh căn thức tỉnh (sim/awakening.ts), chỉ nạp hệ tu sĩ có. */
const ROOT_FX: Readonly<Record<ElementId, readonly string[]>> = {
  kim: ["kiem-khi"],
  moc: ["healing-bloom"],
  thuy: ["frost-nova"],
  hoa: ["small-explosion"],
  tho: ["shield-block", "ground-slam"],
};
/** Tia nối của chiêu này vẽ thành thân rồng tím, dày hơn sét thường. */
const DRAGON_CHAIN = "tu-dien-cuong-long";
/** Kiếm khí của linh căn Kim bay hết làn trong chừng này. */
const BEAM_MS = 260;

const skillFx = (id: string): string[] => {
  const s = GAME_DATA.activeSkills.find((x) => x.id === id);
  if (!s) return [];
  // Chiêu dung hợp có thể ra từ rương bất cứ lúc nào, nên nạp cùng chiêu gốc.
  const fused = GAME_DATA.fusions.filter((f) => f.skill === id).flatMap((f) => skillFx(f.result));
  // Linh thú có dải khung riêng, khỏi nạp hiệu ứng cũ.
  const fx = s.kind === "summon" ? null : s.fx;
  return [fx, s.body, s.hit, s.cast, markOf(s)].filter((k): k is string => !!k).concat(fused);
};

/** Tiền tố hiệu ứng đòn nện của boss, xem slamFx. */
const BOSS_SLAM = "boss-dap-";

const RIFT_FX = "khe-khong-gian";
/** Hiệu ứng chỉ giới có cơ chế đó mới nạp. */
const MECHANIC_FX: Readonly<Partial<Record<ZoneMechanic["kind"], readonly string[]>>> = {
  rifts: [RIFT_FX],
  reviveOnce: ["hon-day"],
  soulPillar: ["hon-day"],
  lightning: ["lightning-strike"],
  tribulation: ["lightning-strike"],
  breath: ["bubbles"],
  gates: ["healing-bloom", "ground-slam"],
};
/** Mỗi mùa một không khí và một màu, theo thứ tự Season. */
const SEASON_LOOKS: readonly { air: AmbienceKind; color: number }[] = [
  { air: "petals", color: 0x4ade80 },
  { air: "embers", color: 0xf87171 },
  { air: "leaves", color: 0xfbbf24 },
  { air: "snow", color: 0x7dd3fc },
];
/** Ba cổng trời, theo thứ tự Gate. */
const GATE_LOOKS = [
  { key: "cong-sinh", name: "Sinh", color: 0x4ade80, text: "#86efac" },
  { key: "cong-thuong", name: "Thương", color: 0xfb923c, text: "#fdba74" },
  { key: "cong-tu", name: "Tử", color: 0xc084fc, text: "#d8b4fe" },
] as const;
/** Hiệu ứng của đạo chủng (sim/dao-seeds.ts), chỉ nạp khi trận có đạo chủng đó. */
const SEED_FX: Readonly<Partial<Record<GameData["daoSeeds"][number]["effect"]["kind"], string>>> = {
  killNova: "kiem-tran",
  trail: "dia-chan",
  thunder: "lightning-strike",
  retaliate: "huyen-loi",
  rebirth: "chan-hoa",
};
/** Sương phủ yêu thú, đạn và hiệu ứng nhưng nằm dưới số sát thương. */
const FOG_DEPTH = 28;
/** Kiếm trên mỗi làn và nửa chiều dài làn. */
const LANE_SWORDS = 3;
const LANE_REACH = 560;
const FX = new Map(FX_MANIFEST.map((f) => [f.key, f]));
/** Hình đạn vẽ bằng hiệu ứng: thu nhỏ cho vừa tầm yêu thú. */
const BODY_SCALE = 0.7;
/** Khoảng cách nhìn tối thiểu giữa hai linh sủng, pixel. */
const PET_GAP = 34;
/** Vòng linh thú triệu hồi lúc rảnh: bán kính tối thiểu và khoảng cách giữa hai con. */
const SUMMON_RING = 44;
const SUMMON_GAP = 30;
const SLOW_TINT = 0x9fd8ff;
const BURN_TINT = 0xffb27a;
const FORTUNE_TINT: Readonly<Record<FortuneKind, number>> = {
  merchant: 0xfacc15,
  cave: 0x4fd1c5,
  duel: 0xf87171,
};
/** Đối thủ so tài mượn ô yêu thú nhưng vẽ bằng hình tu sĩ; số này không trùng loại yêu thú nào. */
const RIVAL_TEX = 1000;

/** Vẽ World bằng Phaser. Mọi sprite tạo sẵn một lần; mỗi frame chỉ đổi vị trí và ẩn hiện. */
export class RunScene extends Phaser.Scene {
  private world!: World;
  private input2!: MoveInput;
  private player!: Phaser.GameObjects.Sprite;
  private playerFeel = { hp: 0, casts: 0, hurt: 0, nextHurt: 0, nextAttack: 0, fall: 0 };
  private readonly look: Look;
  /** Dải động tác của tu sĩ theo ngoại trang. */
  private readonly doll: string;
  /** Màu của vũ khí truyền thuyết và những hiệu ứng, thần thông đổi sang màu đó. */
  private readonly legend: { tint: number; fx: ReadonlySet<string>; skills: ReadonlySet<string> };
  private phantom: Phaser.GameObjects.Image | null = null;
  private phantomLife = 0;
  /** Vị trí vũ khí truyền thuyết trong danh sách công pháp tự phát và số lần đã phát. */
  private legendSlot = -1;
  private legendFired = 0;
  private aura: Phaser.GameObjects.Sprite | null = null;
  private wing: Phaser.GameObjects.Image | null = null;
  /** Các dấu chân dùng xoay vòng; `x`, `y` là chỗ để lại dấu gần nhất. */
  private steps: { img: Phaser.GameObjects.Image; life: number }[] = [];
  private stepAt = { x: 0, y: 0, next: 0 };
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private ground!: Phaser.GameObjects.TileSprite;
  private ambience: Ambience | null = null;
  /** Kiến Mộc Thần Khư: không khí đổi theo mùa. */
  private seasonAir: readonly Ambience[] = [];
  private monsterSprites: Phaser.GameObjects.Image[] = [];
  private monsterTex!: Int16Array;
  private monsterHp!: Float32Array;
  private monsterFlash!: Float32Array;
  /** Cỡ gốc, dáng đi và thời gian còn lại của động tác hiện ra. */
  private monsterScale!: Float32Array;
  private monsterGait: Gait[] = [];
  private monsterBorn!: Float32Array;
  private readonly motion: Motion = { lift: 0, sx: 1, sy: 1, rot: 0 };
  private corpses: Phaser.GameObjects.Image[] = [];
  private corpseLife = new Float32Array(CORPSE_POOL);
  private corpseNext = 0;
  private props: Phaser.GameObjects.Image[] = [];
  private propCell = "";
  private gemSprites: Phaser.GameObjects.Image[] = [];
  private projSprites: Phaser.GameObjects.Image[] = [];
  private projTex: (string | null)[] = [];
  private areaGfx!: Phaser.GameObjects.Graphics;
  private warnGfx!: Phaser.GameObjects.Graphics;
  private itemSprites: Phaser.GameObjects.Image[] = [];
  private itemTex = new Uint8Array(ITEM_CAPACITY);
  private shrine!: Phaser.GameObjects.Image;
  private fortune!: Phaser.GameObjects.Image;
  private shownFortune = false;
  private areaSprites: Phaser.GameObjects.Sprite[] = [];
  private areaSerial = new Uint32Array(AREA_CAPACITY);
  private petViews: PetView[] = [];
  private summonViews: (PetView | null)[] = [];
  /** Hình lệch khỏi vị trí trong mô phỏng bao nhiêu, xem syncPets. */
  private summonOffset: { x: number; y: number }[] = [];
  /** Giây trong trận ở lần vẽ trước: linh sủng đứng hình khi trận dừng, nhanh theo khi tăng tốc. */
  private petClock = 0;
  /** Nhịp tài của từng linh sủng, nhảy lên là vừa dùng. */
  private petWait: number[] = [];
  private petGap = 0;
  private oneShots: Phaser.GameObjects.Sprite[] = [];
  /** Hiệu ứng trong oneShots đang đi theo tu sĩ. */
  private readonly selfShots = new Set<Phaser.GameObjects.Sprite>();
  private oneShotNext = 0;
  /** Hào quang trải dưới chân tu sĩ, theo khóa hiệu ứng; `until` là lúc bắt đầu tan. */
  private readonly steady = new Map<
    string,
    { s: Phaser.GameObjects.Sprite; r: number; until: number }
  >();
  private numbers: Phaser.GameObjects.BitmapText[] = [];
  private numberLife = new Float32Array(0);
  private numberNext = 0;
  private loops = new Set<string>();
  private worldFx!: WorldFx;
  private bossFx!: BossFx;
  /** Boss đã nạp hiệu ứng; tháp đổi boss giữa trận. */
  private bossLoaded: unknown = null;
  private fxKeys: readonly string[] = [];
  private fxAsked = new Set<string>();
  private fxInfo = new Map<string, FxMeta>();
  /** Điểm chạm đất của hiệu ứng, theo tỉ lệ khung. */
  private fxOrigin = new Map<string, readonly [number, number]>();
  /** Linh đăng, trụ chiêu hồn, kiếm của kiếm trận. */
  private mechSprites: Phaser.GameObjects.Image[] = [];
  /** Vòng hơi thở (Quy Khư Thâm Uyên): vẽ trên bầy yêu thú để lúc bị vây vẫn thấy. */
  private airRing: Phaser.GameObjects.Graphics | null = null;
  /** Tên ba cổng trời, luôn nổi trên bầy yêu thú. */
  private gateNames: Phaser.GameObjects.Text[] = [];
  private fog: Phaser.GameObjects.Image | null = null;
  private riftSprites: Phaser.GameObjects.Sprite[] = [];
  private fxKeyByIndex: readonly string[] = FX_MANIFEST.map((f) => f.key);
  private acc = 0;
  private hudAt = 0;
  private herbSeen = { elites: 0, boss: false };
  private speed = 1;
  private god = false;
  private shownLevelUp = false;
  private shownRoot = 0;
  /** Số tầng tháp đã báo; đổi thì lóe sáng lên tầng. */
  private shownFloor = 0;
  /** Bay qua bao nhiêu tầng ở lượt bay đang chạy. */
  private riseFloors = 1;
  private shownSeals = 0;
  /** Chỗ yêu thú gần nhất ngã xuống: Tháp ấn hiện ra từ đó. */
  private lastFall = { x: 0, y: 0 };
  /** Giới đang vẽ; tháp đổi giới giữa trận. */
  private dressed = "";
  private rise: TowerRise | null = null;
  /** Trị số khung trước, để biết lúc nào cần phát tiếng. */
  private heard = { hp: 0, xp: 0, boss: -1 };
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
    actives: [],
    slots: [],
    passives: [],
    cooldowns: [],
    warning: false,
    timeUp: false,
    bossPhantom: false,
    tempo: 0,
    tempoHeld: false,
    paused: false,
    boss: null,
    bossPhase: 0,
    bossElements: [],
    bossBar: 0,
    root: null,
    tower: null,
    shrine: null,
    duel: null,
    status: null,
  };

  private recorder: Recorder | null = null;
  private savedAt = 0;
  private pauseAfterFirstFrame = false;

  constructor(
    private readonly opts: RunSceneOptions,
    private readonly bridge: RunBridge,
  ) {
    super("run");
    this.look = opts.look ?? PLAIN_LOOK;
    this.doll = lookSheet(opts.characterId, this.look);
    const weapon = outfitsOf(opts.characterId).find((o) => o.id === this.look.weapon)?.weapon;
    const own = GAME_DATA.characters.find((c) => c.id === opts.characterId)?.startSkill;
    const start = GAME_DATA.activeSkills.find((s) => s.id === own);
    this.legend = {
      tint: weapon?.tint ?? 0xffffff,
      fx: new Set(
        weapon ? [weapon.proc.fx, start?.fx, start?.body].filter((k) => !!k).map(String) : [],
      ),
      skills: new Set(weapon && own ? [own] : []),
    };
  }

  preload(): void {
    this.load.atlas(ATLAS, assetUrl("sprites/atlas.webp"), assetUrl("sprites/atlas.json"));
    this.load.spritesheet(HERB_TEXTURE, assetUrl(`sprites/${ALCHEMY_SHEET.file}`), {
      frameWidth: ALCHEMY_SHEET.cell,
      frameHeight: ALCHEMY_SHEET.cell,
    });
    this.load.spritesheet(SMALL_TEXTURE, assetUrl(`sprites/${SMALL_SHEET.file}`), {
      frameWidth: SMALL_SHEET.cell,
      frameHeight: SMALL_SHEET.cell,
    });
    this.load.spritesheet(this.doll, assetUrl(`sprites/${this.doll}.webp`), {
      frameWidth: DOLL_FRAME.w,
      frameHeight: DOLL_FRAME.h,
    });
    this.load.spritesheet(PET_SHEET, assetUrl(`sprites/${PET_SHEET}.webp`), {
      frameWidth: PET_FRAME.w,
      frameHeight: PET_FRAME.h,
    });
    if (this.look.phantom) {
      const key = phantomTexture(this.look.phantom);
      this.load.image(key, assetUrl(`sprites/${key}.webp`));
    }
    const { wing, trail } = this.look;
    for (const key of [wing && wingTexture(wing), trail && trailTexture(trail)])
      if (key) this.load.image(key, assetUrl(`sprites/${key}.webp`));
    const ground = groundTexture(this.opts.zoneId);
    this.load.image(ground, assetUrl(`sprites/${ground}.webp`));
    const kind = GAME_DATA.zones.find((z) => z.id === this.opts.zoneId)?.mechanic?.kind;
    const extra = kind && MECHANIC_FX[kind];
    this.fxKeys = extra ? [...COMMON_FX, ...extra] : COMMON_FX;
    for (const key of this.fxKeys) this.queueFx(key);
  }

  private queueFx(key: string): void {
    this.fxAsked.add(key);
    this.load.aseprite(key, assetUrl(`fx/${key}.webp`), assetUrl(`fx/${key}.json`));
  }

  /** Nạp thêm hiệu ứng giữa trận. Chưa xong thì đòn vẫn đánh, chỉ chưa có hình. */
  private needFx(keys: readonly string[]): void {
    const fresh = [...new Set(keys)].filter((k) => !this.fxAsked.has(k));
    if (fresh.length === 0) return;
    for (const key of fresh) this.queueFx(key);
    this.load.once("complete", () => fresh.forEach((k) => this.readyFx(k)));
    this.load.start();
  }

  /** Dựng hoạt ảnh từ sheet đã nạp. */
  private readyFx(key: string): void {
    if (this.anims.exists(key) || !this.textures.exists(key)) return;
    this.anims.createFromAseprite(key);
    const json = this.cache.json.get(key) as { meta?: { pixelfx?: FxMeta } } | undefined;
    const meta = json?.meta?.pixelfx;
    if (!meta) return;
    this.fxInfo.set(key, meta);
    if (meta.loop) this.loops.add(key);
    if (FX.get(key)?.grounded || meta.reach !== undefined)
      this.fxOrigin.set(key, [
        meta.pivot[0] / meta.frameSize[0],
        meta.pivot[1] / meta.frameSize[1],
      ]);
  }

  create(): void {
    makeDigits(this);
    for (const key of this.fxKeys) this.readyFx(key);
    this.cache.bitmapFont.add(
      "digits",
      Phaser.GameObjects.RetroFont.Parse(this, {
        image: "digits",
        width: DIGIT_CELL.w,
        height: DIGIT_CELL.h,
        chars: "0123456789",
        charsPerRow: 10,
        "offset.x": 0,
        "offset.y": 0,
        "spacing.x": 0,
        "spacing.y": 0,
        lineSpacing: 0,
      }),
    );

    const cam = this.cameras.main;
    const prepared = this.opts.prepare(cam.width, cam.height);
    this.world = prepared.world;
    // Chơi tiếp trận dở: tinh anh hạ từ trước không rơi lại.
    this.herbSeen = { elites: this.world.elitesKilled, boss: this.world.bossKilled };
    this.recorder = prepared.recorder;
    const w = this.world;
    this.shownFloor = w.floorsCleared;
    this.shownSeals = w.seals;
    this.needFx([
      ...EVENT_FX,
      "slowed",
      "stunned",
      "burning",
      ...w.skills.actives.flatMap((s) => skillFx(s.id)),
      ...(w.baseStats.procs ?? []).flatMap((p) => (p.fxEnd ? [p.fx, p.fxEnd] : [p.fx])),
      ...(w.awakening.elements.length > 0 ? ["holy-pillar"] : []),
      ...w.awakening.elements.flatMap((e) => ROOT_FX[e]),
      ...w.baseStats.daoSeeds.flatMap((id) => {
        const kind = w.data.daoSeeds.find((x) => x.id === id)?.effect.kind;
        return (kind && SEED_FX[kind]) || [];
      }),
    ]);

    this.ground = this.add
      .tileSprite(0, 0, cam.width, cam.height, groundTexture(this.opts.zoneId))
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-10);
    for (let k = 0; k < PROP_POOL; k++)
      this.props.push(this.add.image(0, 0, ATLAS).setVisible(false).setDepth(-5));
    if (w.floor) this.drawRoom(TOWER.roomRadius);
    drawVignette(this, cam.width, cam.height);
    const vignette = this.add.image(0, 0, "vignette").setOrigin(0).setScrollFactor(0).setDepth(900);
    this.areaGfx = this.add.graphics().setDepth(2);
    for (let a = 0; a < AREA_CAPACITY; a++)
      this.areaSprites.push(this.add.sprite(0, 0, ATLAS, "gem").setVisible(false).setDepth(3));

    const types = w.monsterTypes;
    this.monsterTex = new Int16Array(w.capacity).fill(-1);
    this.monsterHp = new Float32Array(w.capacity);
    this.monsterFlash = new Float32Array(w.capacity);
    this.monsterBorn = new Float32Array(w.capacity);
    this.monsterScale = new Float32Array(w.capacity).fill(1);
    this.monsterGait = new Array<Gait>(w.capacity).fill("walk");
    for (let k = 0; k < CORPSE_POOL; k++)
      this.corpses.push(this.add.image(0, 0, ATLAS, "gem").setVisible(false).setDepth(9));
    for (let i = 0; i < w.capacity; i++) {
      this.monsterSprites.push(
        this.add
          .image(0, 0, ATLAS, types[0]?.id ?? "gem")
          .setVisible(false)
          .setDepth(10),
      );
    }
    for (let g = 0; g < GEM_CAPACITY; g++)
      this.gemSprites.push(this.add.image(0, 0, ATLAS, "gem").setVisible(false).setDepth(5));
    for (let p = 0; p < PROJECTILE_CAPACITY; p++) {
      this.projSprites.push(this.add.image(0, 0, ATLAS, "proj-orb").setVisible(false).setDepth(15));
      this.projTex.push(null);
    }
    this.petClock = w.t;
    this.petViews = w.pets.list.map((p, k) => {
      const claws = PET_LOOKS[p.def.sprite]?.kind;
      const hit = claws === "beast" || claws === "bird" ? "claw-swipe" : "blunt-hit";
      return new PetView(this, p.def.sprite, k * 0.6, ELEMENT_TINT[p.def.element], {
        strike: (x, y, angle) => this.playOnce(hit, x, y, 20, angle),
        land: (x, y) => this.playOnce("poof", x, y, 9)?.setAlpha(0.6),
        warp: (x, y) => this.playOnce("poof", x, y, 20),
      });
    });
    if (this.petViews.length > 0) this.needFx(["claw-swipe", "blunt-hit"]);
    for (let k = 0; k < ONE_SHOT_POOL; k++) {
      const s = this.add.sprite(0, 0, ATLAS, "gem").setVisible(false).setDepth(ONE_SHOT_DEPTH);
      s.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.setVisible(false));
      this.oneShots.push(s);
    }
    const nCap = GAME_DATA.runRules.maxDamageNumbers;
    this.numberLife = new Float32Array(nCap);
    for (let k = 0; k < nCap; k++)
      this.numbers.push(
        this.add.bitmapText(0, 0, "digits", "").setVisible(false).setDepth(30).setOrigin(0.5),
      );

    this.warnGfx = this.add.graphics().setDepth(4);
    const native = (key: string, scale: number) => (this.fxInfo.get(key)?.reach ?? 0) * scale;
    this.worldFx = new WorldFx(
      this,
      w,
      {
        frame: (key, offset) => this.bodyFrame(key, offset),
        origin: (key) => this.fxOrigin.get(key) ?? [0.5, 0.5],
        once: (key, x, y, scale) => this.playOnce(key, x, y, native(key, scale)),
        onSelf: (key, scale) => {
          const s = this.playOnce(key, w.px, w.py, native(key, scale));
          if (s) this.selfShots.add(s);
          return s;
        },
      },
      ATLAS,
    );
    this.bossFx = new BossFx(
      this,
      w,
      {
        info: (key) => this.fxInfo.get(key),
        origin: (key) => this.fxOrigin.get(key) ?? [0.5, 0.5],
        once: (key, x, y, radius, angle) => this.playOnce(key, x, y, radius, angle),
      },
      ATLAS,
    );
    this.dressZone();
    for (let k = 0; k < ITEM_CAPACITY; k++)
      this.itemSprites.push(
        this.add.image(0, 0, ATLAS, "item-chest").setVisible(false).setDepth(6),
      );
    this.shrine = this.add.image(0, 0, ATLAS, "shrine").setVisible(false).setDepth(6);
    this.fortune = this.add.image(0, 0, ATLAS, "fortune-cave").setVisible(false).setDepth(6);
    this.playerShadow = this.add.ellipse(0, 0, 24, 9, 0x000000, 0.45).setDepth(8);
    this.createDoll(this.opts.characterId);
    this.createOutfit();
    if (w.floor) this.rise = new TowerRise(this, this.player);
    this.playerFeel.hp = w.hp;
    this.shownRoot = w.awakening.stage;
    this.playerFeel.casts = w.arsenal.casts;
    cam.startFollow(this.player, true);
    this.input2 = new MoveInput(this);

    this.bridge.commands = {
      pause: () => this.setPaused(true),
      resume: () => this.setPaused(false),
      setTempo: (i) => {
        const at = w.steps;
        if (!w.setTempo(i)) return;
        this.recorder?.cmd(at, Cmd.Tempo, i);
        this.hud.tempo = w.tempo;
        this.bridge.emitHud(this.hud);
      },
      retreat: () => {
        this.recorder?.cmd(w.steps, Cmd.Retreat);
        w.retreat();
        this.setPaused(false);
      },
      result: () => (w.ended ? w.toResult() : null),
      dealt: () => Object.fromEntries(w.damageBySkill),
      stats: () => ({ ...w.mods, hp: w.maxHp, atk: w.baseStats.atk }),
      effectOf: (id, level) => skillEffect(w, id, level, false),
      choose: (i) => {
        const at = w.steps;
        if (w.chooseLevelUp(i)) {
          this.recorder?.cmd(at, Cmd.Choose, i);
          this.publishLevelUp();
        }
      },
      chooseFortune: (i) => {
        const at = w.steps;
        if (w.doorOffer) {
          const from = w.floorsCleared;
          if (!w.chooseDoor(i)) return;
          this.riseFloors = 1 + w.floorsCleared - from;
          // Cửa Phi Thăng bay qua nhiều tầng: lúc bay đã có hoạt ảnh, khỏi lóe như vừa thắng.
          this.shownFloor = w.floorsCleared;
          this.recorder?.cmd(at, Cmd.Door, i);
          this.publishFortune();
        } else if (w.fortunes.choose(i)) {
          this.recorder?.cmd(at, Cmd.Fortune, i);
          this.publishFortune();
        }
      },
      reroll: () => {
        const at = w.steps;
        if (w.rerollLevelUp()) {
          this.recorder?.cmd(at, Cmd.Reroll);
          this.publishLevelUp();
        }
      },
      banish: (i) => {
        const at = w.steps;
        if (w.banishLevelUp(i)) {
          this.recorder?.cmd(at, Cmd.Banish, i);
          this.publishLevelUp();
        }
      },
      dev: {
        fill: (n) => w.fillTo(n),
        killAround: (r) => w.killWithin(r),
        setGodMode: (on) => {
          this.god = on;
        },
        setSpeed: (s) => {
          this.speed = Math.max(1, Math.floor(s));
        },
        levelUp: (n) => {
          w.pendingLevelUps += n;
          w.level += n;
        },
        chest: () => w.collectChest(false),
        fortune: () => w.fortunes.summon(),
      },
    };

    const onResize = (size: Phaser.Structs.Size) => {
      this.ground.setSize(size.width, size.height);
      drawVignette(this, size.width, size.height);
      vignette.setTexture("vignette");
      this.propCell = "";
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => {
      this.scale.off("resize", onResize);
      this.bridge.commands = null;
    });
    this.pauseAfterFirstFrame = this.opts.startPaused === true;
  }

  /** Lưu nhật ký trận (mỗi 10 giây, khi tạm dừng, khi hết trận). */
  private persist(): void {
    if (!this.recorder) return;
    this.recorder.log.steps = this.world.steps;
    this.opts.persist?.(this.recorder.log);
  }

  private setPaused(on: boolean): void {
    if (on) {
      this.persist();
      this.input2.release();
    }
    this.hud.paused = on;
    if (on) this.scene.pause();
    else this.scene.resume();
    this.bridge.emitHud(this.hud);
  }

  private publishFortune(): void {
    const f = this.world.fortunes;
    const doors = this.world.doorOffer;
    const open = f.state === "open" || doors !== null;
    if (open && !this.shownFortune) audio.play("len-cap");
    this.shownFortune = open;
    if (open) this.input2.release();
    if (doors) {
      const { floor } = this.world;
      this.bridge.emitFortune({
        kind: "door",
        name: `Chọn cửa vào tầng ${floor?.no ?? 1}`,
        desc: floor?.boss
          ? "Sau cửa là phân thân boss. Luật chỉ áp cho tầng này."
          : "Mỗi cửa một luật cho tầng này và một phần thưởng khi qua tầng.",
        options: doors.map((d) => ({ name: d.name, gain: d.reward, cost: d.rule, blocked: null })),
      });
      return;
    }
    this.bridge.emitFortune(
      open
        ? {
            kind: "fortune",
            ...FORTUNE_TEXT[f.kind],
            options: f.options.map(({ name, gain, cost, blocked }) => ({
              name,
              gain,
              cost,
              blocked,
            })),
          }
        : null,
    );
  }

  private publishLevelUp(): void {
    const w = this.world;
    const choices = w.levelUp;
    if (choices && !this.shownLevelUp) audio.play("len-cap");
    this.shownLevelUp = choices !== null;
    if (!choices) {
      this.bridge.emitLevelUp(null);
      return;
    }
    this.needFx(choices.flatMap((c) => (c.kind === "active" ? skillFx(c.id) : [])));
    const view: LevelUpView = {
      rerollsLeft: w.skills.rerollsLeft,
      banishesLeft: w.skills.banishesLeft,
      cards: choices.map((c) => {
        if (c.kind === "fallback") {
          return c.id === "hoi-phuc"
            ? {
                kind: c.kind,
                id: c.id,
                name: "Hồi phục",
                desc: "Hồi 30% sinh lực.",
                effect: null,
                fusesWith: null,
                closes: null,
                level: 0,
                maxLevel: 0,
                element: null,
                origin: null,
              }
            : {
                kind: c.kind,
                id: c.id,
                name: "Linh thạch",
                desc: "Nhận 10 linh thạch.",
                effect: null,
                fusesWith: null,
                closes: null,
                level: 0,
                maxLevel: 0,
                element: null,
                origin: null,
              };
        }
        const fusion = fusionHint(w.skills, c, w.cat);
        const skill = c.kind === "active" ? w.cat.actives.get(c.id) : undefined;
        const def = skill ?? w.cat.passives.get(c.id);
        return {
          kind: c.kind,
          id: c.id,
          name: def?.name ?? c.id,
          desc: def?.desc ?? "",
          effect: skillEffect(w, c.id, c.level, true),
          level: c.level,
          maxLevel: def ? maxLevelOf(def) : 1,
          element: skill ? combatElement(skill) : null,
          fusesWith: fusion && (c.kind === "active" ? fusion.passive : fusion.skill),
          closes:
            c.level === 1 && c.kind === "active" && skillSlot(c.id, w.skills, w.cat) === "phu"
              ? (w.skills.unlocked?.find((x) => x !== c.id && !w.skills.banished.includes(x)) ??
                null)
              : null,
          origin: skillOrigin(c.id, w.character.startSkill, w.baseStats),
        };
      }),
    };
    this.bridge.emitLevelUp(view);
  }

  override update(time: number, delta: number): void {
    const w = this.world;
    this.input2.update();

    // Có lượt lên cấp chưa chọn thì dừng mô phỏng và mở bảng (mục 1.8).
    if (w.ended) {
      if (this.shownLevelUp) this.bridge.emitLevelUp(null);
      this.shownLevelUp = false;
    } else if (!w.levelUp && w.openLevelUp()) this.publishLevelUp();
    else if (w.levelUp && !this.shownLevelUp) this.publishLevelUp();

    // Kỳ ngộ hiện sau bảng lên cấp, để nhật ký dựng lại đúng thứ tự.
    const asking = () => w.fortunes.state === "open" || w.doorOffer !== null;
    const meeting = asking() && !w.levelUp && !w.ended;
    if (meeting !== this.shownFortune) this.publishFortune();

    if (!w.levelUp && !meeting && !w.ended && !this.pauseAfterFirstFrame) {
      this.acc += Math.min(delta, 250) / 1000;
      let steps = 0;
      const max = MAX_STEPS_PER_FRAME * this.speed;
      while (this.acc >= STEP && steps < max && !w.levelUp) {
        const ix = quantize(this.input2.x);
        const iy = quantize(this.input2.y);
        for (let s = 0; s < this.speed; s++) {
          this.recorder?.move(w.steps, ix, iy);
          w.step(STEP, ix, iy);
          if (this.god) w.hp = w.maxHp;
        }
        this.acc -= STEP;
        steps += this.speed;
        if (w.pendingLevelUps > 0 || asking()) break;
      }
      if (steps >= max) this.acc = 0;
    } else {
      this.acc = 0;
    }

    this.sync(delta / 1000);
    this.listen();
    if (w.floorsCleared !== this.shownFloor) {
      this.shownFloor = w.floorsCleared;
      this.riseFloors = 1;
      this.cameras.main.flash(350, 243, 217, 139);
      audio.play("len-cap");
      this.preloadNextZone();
    }
    if (w.seals !== this.shownSeals) {
      this.dropSeals(w.seals - this.shownSeals);
      this.shownSeals = w.seals;
    }

    if (w.awakening.stage !== this.shownRoot) {
      this.shownRoot = w.awakening.stage;
      const color = Phaser.Display.Color.ValueToColor(rootColor(w.awakening.elements[0]));
      this.cameras.main.flash(450, color.red, color.green, color.blue);
      audio.play("len-cap");
    }

    if (w.notice) {
      this.bridge.emitNotice(w.notice);
      w.notice = null;
    }

    if (this.recorder && (time - this.savedAt >= SAVE_EVERY_MS || w.ended)) {
      this.savedAt = time;
      this.persist();
    }

    if (time - this.hudAt >= HUD_EVERY_MS || w.ended) {
      this.hudAt = time;
      const h = this.hud;
      h.t = w.clock;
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
      h.tempo = w.tempo;
      h.tempoHeld = w.tempoHeld;
      h.actives = w.skills.actives;
      h.slots = w.skills.actives.map((s) => skillSlot(s.id, w.skills, w.cat));
      h.passives = w.skills.passives;
      h.cooldowns = w.skills.actives.map((_, slot) => w.arsenal.cooldownLeft(slot));
      h.warning = w.encounters.bossIndex >= 0 && w.encounters.moves.warning;
      h.status = w.status;
      const enc = w.encounters;
      h.boss =
        enc.bossIndex >= 0 && w.malive[enc.bossIndex]
          ? (w.mhp[enc.bossIndex] ?? 0) / enc.bossMaxHp
          : null;
      h.bossPhase = enc.bossPhase + 1;
      h.bossElements = enc.bossElements;
      h.bossBar = enc.bossBar;
      h.bossPhantom = enc.bossPhantom;
      const { elements, stage, shieldRatio } = w.awakening;
      h.root = elements.length > 0 ? { elements, stage, shield: shieldRatio } : null;
      const floor = w.floor;
      h.tower = floor
        ? {
            no: floor.no,
            floor: floor.floor,
            zoneId: floor.zoneId,
            seals: w.seals,
            left: w.floorLeft,
            resting: w.resting,
            boss: floor.boss ? (floor.boss.elite ? "elite" : "mid") : null,
            door:
              floor.door && !w.resting ? { name: floor.door.name, timeLeft: w.doorTimeLeft } : null,
          }
        : null;
      h.shrine =
        enc.shrineState === "active"
          ? {
              label: SHRINE_LABEL[enc.shrineKind],
              progress: enc.shrineProgress,
              goal: enc.shrineGoal,
              timeLeft:
                enc.shrineKind === "kill"
                  ? Math.max(0, w.data.runRules.shrines.killWithinSec - enc.shrineTimer)
                  : null,
            }
          : null;
      const f = w.fortunes;
      h.duel =
        f.state === "duel"
          ? { hp: (w.mhp[f.duelist] ?? 0) / f.duelMaxHp, timeLeft: Math.max(0, f.left) }
          : null;
      this.bridge.emitHud(h);
      // Chơi tiếp sau khi mở lại app: dừng sau frame đầu để HUD đã đúng phút.
      if (this.pauseAfterFirstFrame) {
        this.pauseAfterFirstFrame = false;
        this.setPaused(true);
      }
    }
  }

  private listen(): void {
    const w = this.world;
    const boss = w.encounters.bossIndex;
    if (w.hp < this.heard.hp) audio.play("bi-thuong");
    if (w.xp > this.heard.xp) audio.play("linh-khi");
    if (boss >= 0 && this.heard.boss < 0) audio.play("boss-ra");
    this.heard.hp = w.hp;
    this.heard.xp = w.xp;
    this.heard.boss = boss;
  }

  private createDoll(id: string): void {
    const sheet = this.doll;
    for (const action of DOLL_ACTIONS) {
      const key = `${sheet}-${action}`;
      if (this.anims.exists(key)) continue;
      const { fps, loop } = dollAnim(id, action);
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(sheet, { frames: dollFrames(id, action) }),
        frameRate: fps,
        repeat: loop ? -1 : 0,
      });
    }
    this.player = this.add.sprite(0, 0, sheet).setDepth(20);
    this.player.setDisplayOrigin(DOLL_FRAME.ox + 16, DOLL_FRAME.oy + 16);
    this.playDoll("idle");
  }

  private createOutfit(): void {
    const { phantom, aura, wing, trail } = this.look;
    if (phantom) {
      this.phantom = this.add
        .image(0, 0, phantomTexture(phantom))
        .setOrigin(0.5, 1)
        .setDepth(7)
        .setVisible(false);
      const weapon = outfitWith(phantom)?.weapon.id;
      const procs = this.world.baseStats.procs ?? [];
      this.legendSlot = procs.findIndex((p) => p.techniqueId === weapon);
      this.legendFired = this.world.procs.fired[this.legendSlot] ?? 0;
    }
    if (wing)
      this.wing = this.add
        .image(0, 0, wingTexture(wing))
        .setDisplayOrigin(16 - WING.ox, 16 - WING.oy)
        .setDepth(18);
    if (trail) {
      this.stepAt = { x: this.world.px, y: this.world.py, next: 0 };
      this.steps = Array.from({ length: STEP_POOL }, () => ({
        img: this.add.image(0, 0, trailTexture(trail)).setDepth(2).setVisible(false),
        life: 0,
      }));
    }
    const def = aura ? auraById(aura) : undefined;
    if (def) {
      this.needFx([def.fx]);
      this.aura = this.add
        .sprite(0, 0, ATLAS, "gem")
        .setDepth(def.behind ? 19 : 21)
        .setVisible(false);
    }
  }

  private syncOutfit(dt: number): void {
    const w = this.world;
    // Cánh khép mở nhẹ, đứng yên cũng đập.
    this.wing
      ?.setPosition(w.px, w.py)
      .setScale(1 - 0.16 * Math.abs(Math.sin(w.t * 5)), 1)
      .setVisible(!w.dead);
    this.syncSteps(dt);
    const ph = this.phantom;
    if (ph) {
      const fired = w.procs.fired[this.legendSlot] ?? 0;
      if (fired !== this.legendFired) this.phantomLife = PHANTOM_SEC;
      this.legendFired = fired;
      this.phantomLife = Math.max(0, this.phantomLife - dt);
      const k = this.phantomLife / PHANTOM_SEC;
      ph.setVisible(k > 0 && !w.dead)
        .setPosition(w.px, w.py + 6 - (1 - k) * 6)
        .setAlpha(Math.min(0.85, k * 1.6));
    }
    const def = this.look.aura ? auraById(this.look.aura) : undefined;
    const au = this.aura;
    if (!au || !def || !this.anims.exists(def.fx)) return;
    const at = AURA_IN_RUN[def.id];
    if (!au.visible) {
      this.startFx(au, def.fx, at?.radius ?? AURA_RADIUS);
      au.play({ key: def.fx, repeat: -1 }).setAlpha(0.8);
    }
    // Vòng dưới chân đặt ở gót, hiệu ứng bay quanh người đặt ngang thân.
    const feet = this.fxOrigin.has(def.fx);
    au.setPosition(w.px, w.py + (at?.dy ?? (feet ? 14 : 0))).setVisible(!w.dead);
  }

  /** Linh căn đã thức tỉnh: vòng dưới chân theo màu từng hệ, vùng hàn khí và kiếm khí bay ra. */
  private syncRoot(gfx: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const { elements, stage, chilling } = w.awakening;
    w.awakening.beams.drain((_, x, y, angle) => {
      const s = this.playOnce("kiem-khi", x, y, 22, angle);
      if (!s) return;
      this.tweens.add({
        targets: s,
        x: x + Math.cos(angle) * ROOT_AWAKENING.kim.length,
        y: y + Math.sin(angle) * ROOT_AWAKENING.kim.length,
        alpha: 0.2,
        duration: BEAM_MS,
        onComplete: () => s.setVisible(false),
      });
    });
    if (stage === 0 || w.dead) return;
    if (chilling) {
      gfx.fillStyle(rootColor("thuy"), 0.07).fillCircle(w.px, w.py, ROOT_AWAKENING.thuy.radius);
      gfx
        .lineStyle(1, rootColor("thuy"), 0.35)
        .strokeCircle(w.px, w.py, ROOT_AWAKENING.thuy.radius);
    }
    const arc = (Math.PI * 2) / elements.length;
    elements.forEach((e, k) => {
      const from = w.t * 1.2 + k * arc;
      gfx.lineStyle(stage === 2 ? 3 : 2, rootColor(e), 0.8);
      gfx.beginPath();
      gfx.arc(w.px, w.py + 13, stage === 2 ? 19 : 16, from, from + arc * 0.8);
      gfx.strokePath();
    });
  }

  private syncSteps(dt: number): void {
    if (this.steps.length === 0) return;
    const { px, py } = this.world;
    const at = this.stepAt;
    if (Math.hypot(px - at.x, py - at.y) >= STEP_GAP) {
      const s = this.steps[at.next % this.steps.length];
      // Dấu đặt ở chỗ vừa rời đi, lệch hai bên theo từng chân.
      s?.img.setPosition(at.x + (at.next % 2 ? 3 : -3), at.y + 14).setVisible(true);
      if (s) s.life = STEP_SEC;
      this.stepAt = { x: px, y: py, next: at.next + 1 };
    }
    for (const s of this.steps) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.img.setAlpha(Math.max(0, s.life / STEP_SEC)).setVisible(s.life > 0);
    }
  }

  private playDoll(action: DollAction): void {
    this.player.play(`${this.doll}-${action}`, true);
  }

  /** Chọn động tác: ngã, trúng đòn, ra chiêu, rồi mới tới đi và đứng. */
  private syncPlayer(dt: number): void {
    const w = this.world;
    const p = this.player;
    const feel = this.playerFeel;
    const casts = w.arsenal.casts;
    const cast = casts !== feel.casts;
    feel.casts = casts;
    if (w.hp < feel.hp && w.t >= feel.nextHurt) {
      feel.hurt = HURT_SEC;
      feel.nextHurt = w.t + HURT_GAP_SEC;
    }
    feel.hp = w.hp;
    feel.hurt -= dt;

    p.setPosition(w.px, w.py);
    this.playerShadow.setPosition(w.px, w.py + 15);
    // Hình gốc cầm vũ khí bên trái.
    p.setFlipX(w.facing > 0);
    p.setAlpha(w.invuln > 0 && !w.dead && Math.floor(w.t * 20) % 2 === 0 ? 0.5 : 1);

    if (w.dead) {
      this.playDoll("hurt");
      feel.fall = Math.min(FALL_SEC, feel.fall + dt);
      const k = (feel.fall / FALL_SEC) ** 2;
      p.setRotation((w.facing > 0 ? -1 : 1) * k * (Math.PI / 2)).setY(w.py + k * 9);
      return;
    }
    feel.fall = 0;
    p.setRotation(0);
    if (feel.hurt > 0) {
      this.playDoll("hurt");
      return;
    }
    const walking = !w.ended && (this.input2.x !== 0 || this.input2.y !== 0);
    if (cast && w.t >= feel.nextAttack) {
      feel.nextAttack = w.t + ATTACK_GAP_SEC;
      this.playDoll(walking ? "strike" : "attack");
      return;
    }
    const playing = p.anims.isPlaying && p.anims.currentAnim?.repeat === 0;
    if (!playing) this.playDoll(walking ? "walk" : "idle");
  }

  /** Khung đang tới lượt của hình đạn vẽ bằng hiệu ứng; null là dùng hình trong atlas. */
  private bodyFrame(key: string | undefined, offset: number): string | null {
    const meta = key ? this.fxInfo.get(key) : undefined;
    if (!meta) return null;
    return String(Math.floor(this.world.t * meta.fps + offset * 3) % meta.frames);
  }

  private dressBody(s: Phaser.GameObjects.Image, key: string): void {
    const [ox, oy] = this.fxOrigin.get(key) ?? [0.5, 0.5];
    s.setTexture(key, "0").setOrigin(ox, oy).setScale(BODY_SCALE).setFlipY(false).setRotation(0);
  }

  private dropCorpse(from: Phaser.GameObjects.Image, scale: number): void {
    const k = this.corpseNext;
    const c = this.corpses[k];
    this.corpseNext = (k + 1) % CORPSE_POOL;
    if (!c) return;
    c.setFrame(from.frame.name).setPosition(from.x, from.y).setFlipX(from.flipX);
    c.setScale(scale).setVisible(true).setData("y", from.y).setData("scale", scale);
    this.corpseLife[k] = CORPSE_SEC;
  }

  /**
   * Tinh anh và boss vừa chết: thảo dược bay về tu sĩ. Chỉ là hình, số thật do server tính cuối
   * trận từ chính số tinh anh và boss đã hạ, nên không đụng tới World.
   */
  private dropHerb(x: number, y: number): void {
    const { elitesKilled, bossKilled } = this.world;
    const boss = bossKilled && !this.herbSeen.boss;
    const elite = elitesKilled > this.herbSeen.elites;
    if (!boss && !elite) return;
    this.herbSeen = { elites: elitesKilled, boss: bossKilled };
    if (!this.opts.herbDrops) return;
    const code = boss ? "loi-am-thao" : HERB_BAG;
    const img = this.add.image(x, y, HERB_TEXTURE, ALCHEMY_SHEET.keys.indexOf(code)).setDepth(26);
    this.tweens.add({ targets: img, y: y - 34, duration: 380, ease: "Quad.easeOut" });
    const from = { x, y: y - 34 };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay: 700,
      duration: 420,
      ease: "Quad.easeIn",
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 1;
        img.setPosition(
          from.x + (this.world.px - from.x) * k,
          from.y + (this.world.py - from.y) * k,
        );
      },
      onComplete: () => {
        img.destroy();
        audio.play("nhat-do");
      },
    });
  }

  /** Qua tầng tháp: Tháp ấn hiện ra ở chỗ con cuối cùng ngã rồi bay về tu sĩ. */
  private dropSeals(amount: number): void {
    const n = Math.min(SEAL_SPRITES, Math.ceil(amount / 2));
    const { x, y } = this.lastFall;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const [tx, ty] = [x + Math.cos(a) * (n > 1 ? 26 : 0), y + Math.sin(a) * 20 - 14];
      const img = this.add
        .image(x, y, SMALL_TEXTURE, SMALL_SHEET.keys.indexOf("thap-an"))
        .setScale(1.5)
        .setDepth(26);
      this.tweens.add({ targets: img, x: tx, y: ty, duration: 300, ease: "Back.easeOut" });
      this.tweens.addCounter({
        from: 0,
        to: 1,
        delay: 620 + i * 60,
        duration: 380,
        ease: "Quad.easeIn",
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 1;
          img.setPosition(tx + (this.world.px - tx) * k, ty + (this.world.py - ty) * k);
        },
        onComplete: () => {
          img.destroy();
          if (i === 0) audio.play("nhat-do");
        },
      });
    }
  }

  /** Yêu thú chết thì bẹp xuống rồi mờ đi. */
  private syncCorpses(dt: number): void {
    for (let k = 0; k < CORPSE_POOL; k++) {
      const left = this.corpseLife[k] ?? 0;
      const c = this.corpses[k];
      if (left <= 0 || !c) continue;
      this.corpseLife[k] = left - dt;
      if (left - dt <= 0) {
        c.setVisible(false);
        continue;
      }
      const f = (left - dt) / CORPSE_SEC;
      const scale = c.getData("scale") as number;
      const sy = 0.25 + 0.75 * f;
      c.setScale(scale * (1.3 - 0.3 * f), scale * sy).setAlpha(Math.min(1, f * 1.6));
      c.setY((c.getData("y") as number) + (c.height * scale * (1 - sy)) / 2);
    }
  }

  /** Trả sprite đang phát, null nếu hiệu ứng chưa nạp xong. */
  private playOnce(
    key: string,
    x: number,
    y: number,
    size: number,
    angle?: number,
  ): Phaser.GameObjects.Sprite | null {
    if (!this.anims.exists(key)) return null;
    const s = this.oneShots[this.oneShotNext];
    this.oneShotNext = (this.oneShotNext + 1) % ONE_SHOT_POOL;
    if (!s) return null;
    this.selfShots.delete(s);
    this.tweens.killTweensOf(s);
    s.setVisible(true).setPosition(x, y).setAlpha(1).setDepth(ONE_SHOT_DEPTH).setData("up", 0);
    this.startFx(s, key, size, angle);
    return s;
  }

  private startFx(s: Phaser.GameObjects.Sprite, key: string, radius: number, angle?: number): void {
    const [ox, oy] = this.fxOrigin.get(key) ?? [0.5, 0.5];
    s.play(key).setOrigin(ox, oy).setFlipY(false).setRotation(0);
    if (this.legend.fx.has(key)) s.setTint(this.legend.tint);
    else if (s.isTinted) s.clearTint();
    const reach = this.fxInfo.get(key)?.reach;
    s.setScale(reach ? Math.min(3, Math.max(0.25, radius / reach)) : fitScale(s, radius));
    if (angle !== undefined && FX.get(key)?.directional) aim(s, angle, oy);
  }

  /** Mỗi đòn chỉ gia hạn hào quang đang trải, không phóng lại hình. */
  private holdSteady(key: string, radius: number): void {
    if (!this.anims.exists(key)) return;
    let h = this.steady.get(key);
    if (!h) {
      h = { s: this.add.sprite(0, 0, ATLAS, "gem").setDepth(3).setAlpha(0), r: 0, until: 0 };
      this.steady.set(key, h);
    }
    if (h.r !== radius) this.startFx(h.s, key, radius);
    h.r = radius;
    h.until = this.world.t + STEADY_HOLD_SEC;
  }

  /** Trận pháp bung ra khi vừa đặt, chạy khung theo tuổi của vùng rồi tan ở cuối. */
  private beatArea(s: Phaser.GameObjects.Sprite, key: string, radius: number, a: number): void {
    const meta = this.fxInfo.get(key);
    if (!meta) return;
    const left = this.world.arsenal.alife[a] ?? 0;
    const age = Math.max(0, (this.world.arsenal.amax[a] ?? 0) - left);
    const frames = s.anims.currentAnim?.frames ?? [];
    const frame = frames[Math.floor(age * meta.fps) % Math.max(1, frames.length)];
    s.anims.pause(frame);
    s.setScale((radius / (meta.reach ?? radius)) * Math.min(1, 0.5 + age * 3));
    s.setAlpha(Math.min(0.9, left * 3));
  }

  private syncSteady(dt: number): void {
    const w = this.world;
    for (const { s, until } of this.steady.values()) {
      const step = (dt / STEADY_FADE_SEC) * STEADY_ALPHA;
      const on = w.t < until && !w.dead;
      const alpha = Phaser.Math.Clamp(s.alpha + (on ? step : -step), 0, STEADY_ALPHA);
      s.setPosition(w.px, w.py)
        .setAlpha(alpha)
        .setVisible(alpha > 0);
    }
  }

  /** Đặt đạo cụ nền quanh khung nhìn, chỉ làm lại khi khung nhìn sang ô mới. */
  private syncProps(cam: Phaser.Cameras.Scene2D.Camera): void {
    const at = `${Math.floor(cam.scrollX / PROP_SYNC)},${Math.floor(cam.scrollY / PROP_SYNC)}`;
    if (at === this.propCell) return;
    this.propCell = at;
    const list = this.world.obstacles.within(cam.scrollX, cam.scrollY, cam.width, cam.height);
    this.props.forEach((s, n) => {
      const p = list[n];
      s.setVisible(p !== undefined);
      if (p) s.setFrame(p.key).setScale(spriteScale(p.key)).setFlipX(p.flip).setPosition(p.x, p.y);
    });
  }

  /** Nền, không khí, cơ chế và hiệu ứng riêng của giới đang đánh. Gọi lại khi tháp sang trọng mới. */
  private dressZone(): void {
    const { zone, hazards } = this.world;
    this.dressed = zone.id;
    this.loadGround(zone.id, () => {
      if (this.dressed === zone.id) this.ground.setTexture(groundTexture(zone.id));
    });
    const kind = hazards.mech?.kind;
    this.needFx([
      ...decorFx(zone.id),
      ...bossFxKeys(this.world),
      ...((kind && MECHANIC_FX[kind]) ?? []),
    ]);

    for (const a of [this.ambience, ...this.seasonAir]) a?.destroy();
    const air = GROUNDS.find((g) => g.zoneId === zone.id)?.ambience;
    this.ambience = air ? new Ambience(this, air) : null;
    this.seasonAir = hazards.season < 0 ? [] : SEASON_LOOKS.map((s) => new Ambience(this, s.air));

    for (const o of [
      ...this.riftSprites,
      ...this.mechSprites,
      ...this.gateNames,
      this.fog,
      this.airRing,
    ])
      o?.destroy();
    [this.riftSprites, this.mechSprites, this.gateNames] = [[], [], []];
    this.fog = null;
    this.airRing = null;
    for (let k = 0; k < hazards.riftCount; k++)
      this.riftSprites.push(this.add.sprite(0, 0, ATLAS, "gem").setVisible(false).setDepth(7));
    this.createMechanic();
    this.worldFx.dress();
    this.propCell = "";
  }

  private loadGround(zoneId: string, ready: () => void): void {
    const key = groundTexture(zoneId);
    if (this.textures.exists(key)) {
      ready();
      return;
    }
    this.load.once(`filecomplete-image-${key}`, ready);
    this.load.image(key, assetUrl(`sprites/${key}.webp`));
    this.load.start();
  }

  /** Lên tới nửa trên của trọng thì nạp sẵn nền trọng kế, để sang là có hình ngay. */
  private preloadNextZone(): void {
    const f = this.world.floor;
    if (!f || f.floor <= TOWER.bossFloor) return;
    const next = towerZone(this.world.data.zones, f.no + TOWER.floors);
    this.loadGround(next.id, () => undefined);
    this.needFx(decorFx(next.id));
  }

  /** Phòng kín của tháp: ngoài tường tối hẳn, tường là vòng đá có cột. */
  private drawRoom(r: number): void {
    const g = this.add.graphics().setDepth(-4);
    const dark = 1200;
    g.lineStyle(dark, 0x080b12, 0.94).strokeCircle(0, 0, r + dark / 2);
    g.lineStyle(14, 0x2b3448, 1).strokeCircle(0, 0, r + 7);
    g.lineStyle(3, 0x7c8aa8, 1).strokeCircle(0, 0, r + 1);
    g.lineStyle(2, 0xf3d98b, 0.7).strokeCircle(0, 0, r + 14);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = Math.round(Math.cos(a) * (r + 9));
      const y = Math.round(Math.sin(a) * (r + 9));
      g.fillStyle(0x1a2132, 1).fillRect(x - 9, y - 14, 18, 24);
      g.fillStyle(0x55627f, 1).fillRect(x - 7, y - 12, 14, 18);
      g.fillStyle(0xf3d98b, 1).fillRect(x - 3, y - 8, 6, 6);
    }
  }

  /** Hình riêng của cơ chế giới nhánh; giới khác không tạo gì. */
  private createMechanic(): void {
    const hz = this.world.hazards;
    const mech = hz.mech;
    const add = (key: string, depth: number) =>
      this.mechSprites.push(
        this.add
          .image(0, 0, ATLAS, key)
          .setScale(spriteScale(key))
          .setVisible(false)
          .setDepth(depth),
      );
    if (mech?.kind === "fog") {
      drawFog(this);
      this.fog = this.add.image(0, 0, "fog").setDepth(FOG_DEPTH);
      for (let k = 0; k < hz.poolCount; k++) add("linh-dang", FOG_DEPTH + 1);
    } else if (mech?.kind === "breath") this.airRing = this.add.graphics().setDepth(25);
    else if (mech?.kind === "seasons") this.airRing = this.add.graphics().setDepth(25);
    else if (mech?.kind === "gates")
      for (const gate of GATE_LOOKS) {
        add(gate.key, 7);
        this.gateNames.push(
          this.add
            .text(0, 0, gate.name, {
              fontFamily: "VT323",
              fontSize: "18px",
              color: gate.text,
              stroke: "#0e1014",
              strokeThickness: 4,
            })
            .setOrigin(0.5)
            .setVisible(false)
            .setDepth(26),
        );
      }
    else if (mech?.kind === "soulPillar") add("tru-chieu-hon", 7);
    else if (mech?.kind === "swordLanes")
      for (let k = 0; k < mech.lanes * LANE_SWORDS; k++) add("proj-sword", 24);
  }

  private syncMechanic(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const hz = w.hazards;
    const mech = hz.mech;
    const x = hz.spotX;
    const y = hz.spotY;
    switch (mech?.kind) {
      case "swordLanes": {
        const cos = Math.cos(hz.laneAngle);
        const sin = Math.sin(hz.laneAngle);
        const flying = hz.laneFly > 0;
        const p = 1 - Math.max(0, hz.laneWarn) / mech.delay;
        for (let n = 0; n < mech.lanes; n++) {
          const off = (n - (mech.lanes - 1) / 2) * mech.spacing;
          const cx = hz.laneX - sin * off;
          const cy = hz.laneY + cos * off;
          if (hz.laneWarn > 0) {
            // Làn đậm dần, hai mép sáng: khe giữa hai làn là chỗ đứng.
            const half = mech.width / 2;
            const at = (along: number, across: number) =>
              new Phaser.Math.Vector2(
                cx + cos * along - sin * across,
                cy + sin * along + cos * across,
              );
            const corners = [
              at(-LANE_REACH, -half),
              at(LANE_REACH, -half),
              at(LANE_REACH, half),
              at(-LANE_REACH, half),
            ];
            g.fillStyle(0xf87171, 0.1 + 0.25 * p).fillPoints(corners, true);
            g.lineStyle(1, 0xf87171, 0.8).strokePoints(corners, true);
          }
          for (let k = 0; k < LANE_SWORDS; k++) {
            const s = this.mechSprites[n * LANE_SWORDS + k];
            if (!s) continue;
            s.setVisible(flying);
            if (!flying) continue;
            const t = 1 - hz.laneFly / LANE_FLY_SEC;
            const along = LANE_REACH * (2 * t - 1) + (k - (LANE_SWORDS - 1) / 2) * 130;
            s.setPosition(cx + cos * along, cy + sin * along)
              .setScale(2)
              .setRotation(hz.laneAngle + (spriteFacing("proj-sword") ?? 0));
          }
        }
        break;
      }
      case "soulPillar": {
        const up = hz.spotLeft > 0;
        this.mechSprites[0]?.setVisible(up).setPosition(x, y).setScale(2);
        if (!up) break;
        const p = Math.min(1, hz.breakProgress / mech.breakSec);
        g.fillStyle(0xa855f7, 0.12).fillCircle(x, y, mech.radius);
        g.lineStyle(2, 0xc084fc, 0.6 + 0.3 * Math.sin(w.t * 5)).strokeCircle(x, y, mech.radius);
        g.fillStyle(0x4fd1a1, 0.3).fillCircle(x, y, mech.radius * p);
        this.pointTo(g, x, y, 0xc084fc);
        break;
      }
      case "fog": {
        this.fog?.setPosition(w.px, w.py).setScale(hz.sight / FOG_HOLE);
        for (let k = 0; k < hz.poolCount; k++) {
          const lx = hz.poolX[k] ?? 0;
          const ly = hz.poolY[k] ?? 0;
          this.mechSprites[k]
            ?.setVisible((hz.poolLife[k] ?? 0) > 0)
            .setPosition(lx, ly + Math.sin(w.t * 3 + k) * 2);
          g.lineStyle(1, 0xfacc15, 0.6).strokeCircle(lx, ly, mech.lampRadius);
        }
        break;
      }
      case "shelter": {
        if (hz.spotLeft <= 0) break;
        const p = 1 - hz.spotLeft / mech.warnSec;
        const view = this.cameras.main.worldView;
        g.fillStyle(0xdc2626, 0.05 + 0.2 * p).fillRect(view.x, view.y, view.width, view.height);
        g.fillStyle(0x4fd1a1, 0.3).fillCircle(x, y, mech.radius);
        g.lineStyle(3, 0x4fd1a1, 0.9).strokeCircle(x, y, mech.radius);
        g.lineStyle(2, 0xfde68a, 0.9).strokeCircle(x, y, mech.radius * (1 - p));
        this.pointTo(g, x, y, 0x4fd1a1);
        break;
      }
      case "quicksand":
        for (let k = 0; k < hz.poolCount; k++) {
          const qx = hz.poolX[k] ?? 0;
          const qy = hz.poolY[k] ?? 0;
          g.fillStyle(0x4a3212, 0.5).fillCircle(qx, qy, mech.radius);
          // Các vòng co dần vào tâm cho thấy cát đang lún.
          for (let n = 0; n < 3; n++) {
            const p = 1 - ((w.t * 0.35 + n / 3 + k * 0.2) % 1);
            g.lineStyle(2, 0xd9a650, 0.25 + 0.4 * (1 - p)).strokeCircle(qx, qy, mech.radius * p);
          }
          g.lineStyle(1, 0xe8c98a, 0.7).strokeCircle(qx, qy, mech.radius);
        }
        if (hz.standSec > 0) {
          const p = Math.min(1, hz.standSec / Math.max(0.01, mech.graceSec));
          g.lineStyle(2, p >= 1 ? 0xef4444 : 0xe8c98a, 0.9).strokeCircle(w.px, w.py, 14 + 6 * p);
        }
        break;
      case "blackHole": {
        if (hz.spotLeft <= 0) break;
        const fade = Math.min(1, hz.spotLeft, mech.lifeSec - hz.spotLeft + 0.2);
        g.lineStyle(1, 0xa78bfa, 0.35 * fade).strokeCircle(x, y, mech.radius);
        for (let n = 0; n < 4; n++) {
          const p = 1 - ((w.t * 0.6 + n / 4) % 1);
          const a = w.t * 3 + n * 1.6;
          g.lineStyle(3, 0xa78bfa, 0.6 * (1 - p) * fade + 0.1);
          g.beginPath();
          g.arc(x, y, mech.core + (mech.radius - mech.core) * p, a, a + 1.9);
          g.strokePath();
        }
        g.fillStyle(0x05030a, 0.95 * fade).fillCircle(x, y, mech.core);
        g.lineStyle(3, 0xf0abfc, 0.9 * fade).strokeCircle(x, y, mech.core);
        break;
      }
      case "sunWheel": {
        if (hz.spotLeft <= 0) break;
        const warn = hz.spotLeft > mech.lifeSec;
        const p = warn ? 1 - (hz.spotLeft - mech.lifeSec) / mech.warnSec : 1;
        const fade = Math.min(1, hz.spotLeft * 2);
        for (let k = 0; k < mech.arms; k++) {
          const a = hz.wheelAngle + (k / mech.arms) * Math.PI * 2;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const beam = (half: number, color: number, alpha: number) =>
            g
              .fillStyle(color, alpha * fade)
              .fillPoints(
                [
                  new Phaser.Math.Vector2(x - sin * half, y + cos * half),
                  new Phaser.Math.Vector2(
                    x + cos * mech.reach - sin * half,
                    y + sin * mech.reach + cos * half,
                  ),
                  new Phaser.Math.Vector2(
                    x + cos * mech.reach + sin * half,
                    y + sin * mech.reach - cos * half,
                  ),
                  new Phaser.Math.Vector2(x + sin * half, y - cos * half),
                ],
                true,
              );
          if (warn) beam(mech.width / 2, 0xf87171, 0.12 + 0.25 * p);
          else {
            beam(mech.width / 2 + 5, 0xf59e0b, 0.25);
            beam(mech.width / 2, 0xfde047, 0.55);
            beam(mech.width / 6, 0xffffff, 0.85);
          }
        }
        // Mũi tên cong quanh trụ cho biết chiều quay.
        const turn = hz.wheelDir * w.t * 2;
        g.lineStyle(3, 0xfef3c7, 0.9 * fade);
        for (let k = 0; k < 2; k++) {
          const a = turn + k * Math.PI;
          g.beginPath();
          g.arc(x, y, 34, a, a + hz.wheelDir * 1.6, hz.wheelDir < 0);
          g.strokePath();
          const tip = a + hz.wheelDir * 1.6;
          const [tx, ty] = [x + Math.cos(tip) * 34, y + Math.sin(tip) * 34];
          const ahead = tip + (hz.wheelDir * Math.PI) / 2;
          g.fillStyle(0xfef3c7, 0.9 * fade).fillTriangle(
            tx + Math.cos(ahead) * 11,
            ty + Math.sin(ahead) * 11,
            tx + Math.cos(tip) * 7,
            ty + Math.sin(tip) * 7,
            tx - Math.cos(tip) * 7,
            ty - Math.sin(tip) * 7,
          );
        }
        g.fillStyle(0xfde047, 0.5 * p * fade).fillCircle(x, y, 22);
        g.fillStyle(0xffffff, 0.95 * p * fade).fillCircle(x, y, 13);
        break;
      }
      case "gears":
        for (let k = 0; k < hz.poolCount; k++) {
          if ((hz.poolLife[k] ?? 0) <= 0) continue;
          const gx = hz.poolX[k] ?? 0;
          const gy = hz.poolY[k] ?? 0;
          const a = hz.gearAngle[k] ?? 0;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const r = mech.radius;
          const left = (hz.poolLife[k] ?? 0) * mech.speed;
          const at = (along: number, across: number) =>
            new Phaser.Math.Vector2(
              gx + cos * along - sin * across,
              gy + sin * along + cos * across,
            );
          const p = 1 - Math.max(0, hz.gearWarn) / mech.delay;
          const track = [at(0, -r), at(left, -r), at(left, r), at(0, r)];
          g.fillStyle(0xf87171, hz.gearWarn > 0 ? 0.08 + 0.2 * p : 0.12).fillPoints(track, true);
          g.lineStyle(1, 0xf87171, 0.7).strokePoints(track, true);
          // Mũi tên trên đường lăn chỉ chiều chạy.
          g.lineStyle(3, 0xfca5a5, 0.7);
          for (let s = 60 + ((w.t * 90) % 120); s < left; s += 120)
            g.strokePoints([at(s - 9, -11), at(s, 0), at(s - 9, 11)]);
          if (hz.gearWarn > 0) continue;
          const spin = (w.t * mech.speed) / r;
          g.fillStyle(0x64748b, 1);
          for (let t = 0; t < 8; t++) {
            const b = spin + (t / 8) * Math.PI * 2;
            const tooth = (d: number, off: number) =>
              new Phaser.Math.Vector2(gx + Math.cos(b + off) * d, gy + Math.sin(b + off) * d);
            g.fillPoints(
              [tooth(r * 0.75, -0.24), tooth(r, -0.13), tooth(r, 0.13), tooth(r * 0.75, 0.24)],
              true,
            );
          }
          g.fillCircle(gx, gy, r * 0.8);
          g.fillStyle(0x94a3b8, 1).fillCircle(gx, gy, r * 0.62);
          g.fillStyle(0x475569, 1);
          for (let t = 0; t < 4; t++) {
            const b = spin + (t / 4) * Math.PI * 2;
            g.fillCircle(gx + Math.cos(b) * r * 0.38, gy + Math.sin(b) * r * 0.38, r * 0.13);
          }
          g.fillStyle(0xfbbf24, 1).fillCircle(gx, gy, r * 0.15);
        }
        break;
      case "seasons": {
        // Vòng quanh tu sĩ: màu là mùa, cung là phần còn lại của mùa.
        const look = SEASON_LOOKS[hz.season];
        const a = this.airRing?.clear();
        if (!a || !look) break;
        const share = 1 - (w.t % mech.seasonSec) / mech.seasonSec;
        a.lineStyle(4, 0x0e1014, 0.5).strokeCircle(w.px, w.py, 24);
        a.lineStyle(3, look.color, 0.9).beginPath();
        a.arc(w.px, w.py, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
        a.strokePath();
        const v = this.cameras.main.worldView;
        g.fillStyle(look.color, 0.07).fillRect(v.x, v.y, v.width, v.height);
        break;
      }
      case "gates": {
        const open = hz.spotLeft > 0;
        const blink = hz.spotLeft < 3 ? 0.6 + 0.4 * Math.sin(w.t * 14) : 1;
        GATE_LOOKS.forEach((look, k) => {
          const gx = hz.poolX[k] ?? 0;
          const gy = hz.poolY[k] ?? 0;
          this.mechSprites[k]?.setVisible(open).setPosition(gx, gy).setAlpha(blink);
          this.gateNames[k]?.setVisible(open).setPosition(gx, gy - 34);
          if (!open) return;
          g.fillStyle(look.color, 0.22 * blink).fillCircle(gx, gy, mech.radius);
          g.lineStyle(2, look.color, 0.9 * blink).strokeCircle(gx, gy, mech.radius);
          this.pointTo(g, gx, gy, look.color);
        });
        if (hz.mightLeft > 0)
          g.lineStyle(3, 0xfb923c, 0.5 + 0.3 * Math.sin(w.t * 8)).strokeCircle(w.px, w.py, 22);
        break;
      }
      case "breath": {
        const share = hz.air / mech.maxSec;
        let near = Infinity;
        let [nx, ny] = [0, 0];
        for (let k = 0; k < hz.poolCount; k++) {
          if ((hz.poolLife[k] ?? 0) <= 0) continue;
          const bx = hz.poolX[k] ?? 0;
          const by = (hz.poolY[k] ?? 0) + Math.sin(w.t * 2.5 + k * 2) * 3;
          const r = mech.bubbleRadius;
          g.fillStyle(0xbae6fd, 0.35).fillCircle(bx, by, r);
          g.lineStyle(2, 0xe0f2fe, 0.95).strokeCircle(bx, by, r);
          g.fillStyle(0xffffff, 0.9).fillCircle(bx - r * 0.35, by - r * 0.4, r * 0.2);
          const d = Math.hypot(bx - w.px, by - w.py);
          if (d < near) [near, nx, ny] = [d, bx, by];
        }
        // Vòng hơi thở quanh tu sĩ, đỏ dần khi sắp cạn.
        const a = this.airRing?.clear();
        if (!a) break;
        const color = share > 0.5 ? 0x7dd3fc : share > 0.25 ? 0xfacc15 : 0xef4444;
        a.lineStyle(4, 0x0e1014, 0.6).strokeCircle(w.px, w.py, 24);
        if (share > 0) {
          a.lineStyle(3, color, 0.95).beginPath();
          a.arc(w.px, w.py, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
          a.strokePath();
        } else a.lineStyle(3, color, 0.5 + 0.5 * Math.sin(w.t * 12)).strokeCircle(w.px, w.py, 24);
        if (share < 0.5 && near < Infinity) this.pointTo(a, nx, ny, 0xbae6fd);
        break;
      }
    }
  }

  /** Mũi tên quanh tu sĩ chỉ tới điểm cần đến khi nó còn xa. */
  private pointTo(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number): void {
    const w = this.world;
    const dx = x - w.px;
    const dy = y - w.py;
    const d = Math.hypot(dx, dy);
    if (d < 110) return;
    const ux = dx / d;
    const uy = dy / d;
    const tx = w.px + ux * 52;
    const ty = w.py + uy * 52;
    g.fillStyle(color, 0.95).fillTriangle(
      tx + ux * 12,
      ty + uy * 12,
      tx - uy * 7,
      ty + ux * 7,
      tx + uy * 7,
      ty - ux * 7,
    );
  }

  /** Linh thú triệu hồi trong trận và linh sủng mang từ ngoài vào. */
  private syncPets(): void {
    const w = this.world;
    const ars = w.arsenal;
    const dt = Math.max(0, w.t - this.petClock);
    this.petClock = w.t;
    const at = (i: number) => (i >= 0 && w.malive[i] ? { x: w.mx[i] ?? 0, y: w.my[i] ?? 0 } : null);

    // Lúc rảnh mô phỏng xếp linh thú sát nhau quanh tu sĩ; hình thì giãn đều ra cho khỏi đè lên nhau.
    const total = ars.sslot.reduce((n, slot) => n + (slot >= 0 ? 1 : 0), 0);
    const ring = Math.max(SUMMON_RING, (total * SUMMON_GAP) / (Math.PI * 2));
    let nth = 0;
    for (let k = 0; k < SUMMON_CAPACITY; k++) {
      const slot = ars.sslot[k] ?? -1;
      const skill = slot >= 0 ? ars.slotSkill[slot] : null;
      const view = this.summonViews[k];
      const key = skill ? summonTexture(skill) : null;
      if (view && view.key !== key) {
        view.destroy();
        this.summonViews[k] = null;
      }
      if (!skill || !key) continue;
      const v = (this.summonViews[k] ??= new PetView(this, key, k * 0.37, skillTint(skill), null));
      if (this.legend.skills.has(skill.id)) v.dye(this.legend.tint);
      const x = ars.sx[k] ?? 0;
      const y = ars.sy[k] ?? 0;
      const target = at(ars.starget[k] ?? -1);
      const angle = (nth++ / total) * Math.PI * 2;
      const off = (this.summonOffset[k] ??= { x: 0, y: 0 });
      const ease = Math.min(1, dt * 6);
      off.x += ((target ? 0 : w.px + Math.cos(angle) * ring - x) - off.x) * ease;
      off.y += ((target ? 0 : w.py + Math.sin(angle) * ring * 0.8 - y) - off.y) * ease;
      v.update(dt, { x: x + off.x, y: y + off.y, cd: ars.scd[k] ?? 0, target });
    }

    // Hai con cùng đuổi một mục tiêu thì tách hình ra hai bên cho khỏi đè lên nhau.
    const [p0, p1] = w.pets.list;
    let gap = 0;
    if (p0 && p1) {
      const d = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      gap = Math.max(0, PET_GAP - d) / 2;
    }
    this.petGap += (gap - this.petGap) * Math.min(1, dt * 8);
    w.pets.list.forEach((p, k) => {
      const view = this.petViews[k];
      if (!view) return;
      if (p.wait > (this.petWait[k] ?? Infinity) + 0.5) view.motion.useTalent();
      this.petWait[k] = p.wait;
      const side = k === 0 ? -this.petGap : this.petGap;
      view.update(dt, { x: p.x + side, y: p.y + side / 2, cd: p.cd, target: at(p.target) });
    });
  }

  private syncFortune(g: Phaser.GameObjects.Graphics): void {
    const w = this.world;
    const f = w.fortunes;
    const here = f.state === "idle" || f.state === "open";
    this.fortune.setVisible(here);
    if (here) {
      const key = f.kind === "duel" ? characterSprite(f.rival) : `fortune-${f.kind}`;
      this.fortune.setFrame(key).setScale(spriteScale(key)).setPosition(f.x, f.y);
      const tint = FORTUNE_TINT[f.kind];
      g.lineStyle(2, tint, 0.6 + 0.3 * Math.sin(w.t * 4)).strokeCircle(f.x, f.y, 26);
      this.pointTo(g, f.x, f.y, tint);
    }
    if (f.duelist >= 0) {
      const x = w.mx[f.duelist] ?? 0;
      const y = w.my[f.duelist] ?? 0;
      g.lineStyle(2, FORTUNE_TINT.duel, 0.9).strokeCircle(x, y, 22 + 2 * Math.sin(w.t * 5));
      this.pointTo(g, x, y, FORTUNE_TINT.duel);
    }
  }

  private sync(dt: number): void {
    const w = this.world;
    if (w.zone.id !== this.dressed) this.dressZone();
    const ars = w.arsenal;
    this.syncPlayer(dt);
    this.syncOutfit(dt);
    this.syncCorpses(dt);
    const cam = this.cameras.main;
    this.rise?.update(w.rising, this.riseFloors, cam);
    this.ground.setTilePosition(cam.scrollX, cam.scrollY);
    this.syncProps(cam);
    if (this.seasonAir.length > 0)
      this.seasonAir.forEach((a, k) => (k === w.hazards.season ? a.update(w.t, cam) : a.clear()));
    else this.ambience?.update(w.t, cam);

    const types = w.monsterTypes;
    for (let i = 0; i < w.capacity; i++) {
      const s = this.monsterSprites[i];
      if (!s) continue;
      if (w.malive[i]) {
        const type = w.mtype[i] ?? 0;
        const rival = i === w.fortunes.duelist;
        const tex = rival ? RIVAL_TEX : type;
        if (this.monsterTex[i] !== tex) {
          const id = rival ? characterSprite(w.fortunes.rival) : (types[type]?.id ?? "gem");
          s.setFrame(id);
          this.monsterScale[i] = spriteScale(id);
          this.monsterGait[i] = gaitOf(id);
          this.monsterTex[i] = tex;
        }
        const hp = w.mhp[i] ?? 0;
        // Lửa cháy bào máu từng khung: đã có màu lửa, không chớp trắng liên tục.
        if (s.visible && (this.monsterHp[i] ?? 0) - hp > w.burnOf(i) * BURN_FLASH_SEC) {
          this.monsterFlash[i] = FLASH_SEC;
          s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
        }
        this.monsterHp[i] = hp;
        let shake = 0;
        const flash = this.monsterFlash[i] ?? 0;
        if (flash > 0) {
          this.monsterFlash[i] = flash - dt;
          shake = flash > FLASH_SEC / 2 ? 2 : -2;
          if (flash - dt <= 0) s.clearTint();
        } else if ((w.mburnSec[i] ?? 0) > 0)
          s.setTint(BURN_TINT).setTintMode(Phaser.TintModes.MULTIPLY);
        else if (w.isSlowed(i)) s.setTint(SLOW_TINT).setTintMode(Phaser.TintModes.MULTIPLY);
        else if (s.isTinted) s.clearTint();
        if (!s.visible) {
          this.monsterBorn[i] = BORN_SEC;
          this.worldFx.born(i);
        }
        const born = Math.max(0, this.monsterBorn[i] ?? 0);
        if (born > 0) this.monsterBorn[i] = born - dt;
        const grow = 1 - born / BORN_SEC;
        const m = this.motion;
        gaitAt(this.monsterGait[i] ?? "walk", w.t, i * 0.7, m);
        const mx = w.mx[i] ?? 0;
        const my = w.my[i] ?? 0;
        // Sát tu sĩ thì chồm tới từng nhịp.
        const dx = w.px - mx;
        const dy = w.py - my;
        const d = Math.hypot(dx, dy);
        const reach = LUNGE_RANGE + (types[type]?.radius ?? 0);
        const lunge = d > 1 && d < reach ? Math.max(0, Math.sin(w.t * 12 + i)) * LUNGE_PX : 0;
        const scale = this.monsterScale[i] ?? 1;
        const sy = m.sy * grow;
        s.setScale(scale * m.sx * grow, scale * sy).setRotation(m.rot);
        s.setPosition(
          mx + shake + (lunge > 0 ? (dx / d) * lunge : 0),
          // Co giãn quanh chân chứ không quanh tâm hình.
          my - m.lift + (s.height * scale * (1 - sy)) / 2 + (lunge > 0 ? (dy / d) * lunge : 0),
        );
        // Yêu thú trong bộ hình đều quay mặt sang trái.
        s.setFlipX(w.mflip[i] !== 1);
        if (!s.visible) s.setVisible(true);
        // Boss lặn vào sương thì chỉ còn bóng mờ.
        const veiled = w.encounters.moves.hidden && i === w.encounters.bossIndex;
        s.setAlpha(veiled ? 0 : 1);
      } else if (s.visible) {
        this.dropCorpse(s, this.monsterScale[i] ?? 1);
        this.dropHerb(s.x, s.y);
        this.lastFall = { x: s.x, y: s.y };
        this.worldFx.died(i, s.x, s.y);
        s.setVisible(false).clearTint();
        this.monsterFlash[i] = 0;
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

    // Đạn
    for (let p = 0; p < PROJECTILE_CAPACITY; p++) {
      const s = this.projSprites[p];
      if (!s) continue;
      const slot = ars.pslot[p] ?? -1;
      const skill = slot >= 0 ? ars.slotSkill[slot] : null;
      if (!skill) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      const body = this.bodyFrame(skill.body, p);
      const tex = body ? (skill.body ?? "") : projectileTexture(skill);
      if (this.projTex[p] !== tex) {
        if (body && skill.body) this.dressBody(s, skill.body);
        else s.setTexture(ATLAS, tex).setOrigin(0.5).setScale(1).setFlipY(false);
        this.projTex[p] = tex;
      }
      if (this.legend.skills.has(skill.id)) s.setTint(this.legend.tint);
      else if (s.isTinted) s.clearTint();
      if (body) s.setFrame(body, false, false);
      const lift = ars.pmode[p] === Mode.Arc ? (ars.plift[p] ?? 0) : 0;
      s.setPosition(ars.px[p] ?? 0, (ars.py[p] ?? 0) - lift);
      if (body) {
        if (FX.get(tex)?.directional)
          aim(
            s,
            // Vật xoay quanh người không có vận tốc riêng: mũi hướng theo tiếp tuyến vòng xoay.
            ars.pmode[p] === Mode.Orbit
              ? Math.atan2((ars.py[p] ?? 0) - w.py, (ars.px[p] ?? 0) - w.px) + Math.PI / 2
              : Math.atan2(ars.pvy[p] ?? 0, ars.pvx[p] ?? 0),
            this.fxOrigin.get(tex)?.[1] ?? 0.5,
          );
        else s.setRotation(0);
      } else {
        const facing = spriteFacing(tex);
        s.setRotation(facing === null ? 0 : Math.atan2(ars.pvy[p] ?? 0, ars.pvx[p] ?? 0) + facing);
      }
      if (!s.visible) s.setVisible(true);
    }

    // Vùng: vòng mờ theo màu hệ, hiệu ứng lặp nếu có, hiệu ứng một lần khi vừa xuất hiện.
    const gfx = this.areaGfx;
    gfx.clear();
    for (let a = 0; a < AREA_CAPACITY; a++) {
      const sp = this.areaSprites[a];
      const slot = ars.aslot[a] ?? -1;
      const skill = slot >= 0 ? ars.slotSkill[slot] : null;
      if (!skill || !sp) {
        if (sp?.visible) sp.setVisible(false);
        continue;
      }
      const x = ars.ax[a] ?? 0;
      const y = ars.ay[a] ?? 0;
      const r = ars.ar[a] ?? 0;
      const k = Math.max(0, (ars.alife[a] ?? 0) / Math.max(0.001, ars.amax[a] ?? 1));
      const tint = skillTint(skill);
      const fresh = this.areaSerial[a] !== ars.aserial[a];
      if (fresh) this.areaSerial[a] = ars.aserial[a] ?? 0;
      if (skill.fx && FX.get(skill.fx)?.steady) {
        if (sp.visible) sp.setVisible(false);
        if (fresh) this.holdSteady(skill.fx, r);
        continue;
      }
      const round = ars.ashape[a] === Shape.Circle;
      const angle = round ? undefined : (ars.aangle[a] ?? 0);
      if (round) {
        gfx.fillStyle(tint, 0.12 * k).fillCircle(x, y, r);
        gfx.lineStyle(1, tint, 0.5 * k).strokeCircle(x, y, r);
      }
      if (skill.fx && this.loops.has(skill.fx)) {
        if (fresh || !sp.visible) {
          sp.setVisible(true);
          this.startFx(sp, skill.fx, r, angle);
        }
        sp.setPosition(x, y).setAlpha(Math.min(0.6, k * 3));
        if (FX.get(skill.fx)?.beat) this.beatArea(sp, skill.fx, r, a);
      } else {
        if (sp.visible) sp.setVisible(false);
        if (fresh && skill.fx) this.playOnce(skill.fx, x, y, r, angle);
      }
    }

    // Sét nhảy: đường gãy khúc giữa hai con, đổi dáng mỗi khung hình.
    for (let l = 0; l < LINK_CAPACITY; l++) {
      const left = ars.llife[l] ?? 0;
      if (left <= 0) continue;
      const x1 = ars.lx1[l] ?? 0;
      const y1 = ars.ly1[l] ?? 0;
      const dx = (ars.lx2[l] ?? 0) - x1;
      const dy = (ars.ly2[l] ?? 0) - y1;
      const d = Math.hypot(dx, dy) || 1;
      const parts = Math.max(2, Math.round(d / 16));
      const points = Array.from({ length: parts + 1 }, (_, n) => {
        const off = n === 0 || n === parts ? 0 : Phaser.Math.Between(-7, 7);
        return new Phaser.Math.Vector2(
          x1 + (dx * n) / parts - (dy / d) * off,
          y1 + (dy * n) / parts + (dx / d) * off,
        );
      });
      const dragon = ars.slotSkill[ars.lslot[l] ?? -1]?.id === DRAGON_CHAIN;
      gfx
        .lineStyle(dragon ? 9 : 4, dragon ? 0x8a3cd0 : 0x3f7fe0, (0.5 * left) / LINK_SEC)
        .strokePoints(points);
      gfx
        .lineStyle(dragon ? 3 : 2, dragon ? 0xf0d8ff : 0xe8f6ff, left / LINK_SEC)
        .strokePoints(points);
    }

    this.syncSteady(dt);
    this.syncPets();

    // Vật phẩm trên đất, linh đàn, vùng báo trước
    const enc = w.encounters;
    for (let k = 0; k < ITEM_CAPACITY; k++) {
      const s = this.itemSprites[k];
      if (!s) continue;
      const type = enc.itype[k] ?? Item.None;
      if (type === Item.None) {
        if (s.visible) {
          s.setVisible(false);
          audio.play("nhat-do");
        }
        continue;
      }
      if (this.itemTex[k] !== type) {
        const key = ITEM_TEXTURE[type] ?? "item-chest";
        s.setFrame(key).setScale(spriteScale(key));
        this.itemTex[k] = type;
      }
      s.setPosition(enc.ix[k] ?? 0, (enc.iy[k] ?? 0) + Math.sin(w.t * 4 + k) * 3);
      if (!s.visible) s.setVisible(true);
    }
    const warn = this.warnGfx;
    warn.clear();
    if (enc.shrineState !== "none") {
      this.shrine.setVisible(true).setPosition(enc.shrineX, enc.shrineY);
      const sr =
        enc.shrineState === "active" && enc.shrineKind === "stand"
          ? w.data.runRules.shrines.standRadius
          : 24;
      warn.lineStyle(1, 0x4fd1a1, 0.7).strokeCircle(enc.shrineX, enc.shrineY, sr);
    } else if (this.shrine.visible) {
      this.shrine.setVisible(false);
    }
    this.syncFortune(warn);
    if (enc.bossElite && enc.bossIndex >= 0) {
      // Hào quang boss tinh anh: vòng ngoài sáng khi còn khiên.
      const b = enc.bossIndex;
      const r = w.monsterRadius(b) + 6 + 2 * Math.sin(w.t * 5);
      warn.lineStyle(2, 0xf3d98b, 0.9).strokeCircle(w.mx[b] ?? 0, w.my[b] ?? 0, r);
      if ((w.mshield[b] ?? 0) > 0)
        warn.lineStyle(2, 0x7dd3fc, 0.9).strokeCircle(w.mx[b] ?? 0, w.my[b] ?? 0, r + 6);
    }
    if (enc.bossElements.length > 1 && enc.bossIndex >= 0) {
      // Boss nhiều hệ: vòng dưới chân theo màu hệ đang mang.
      const b = enc.bossIndex;
      const tint = ELEMENT_TINT[enc.bossElement];
      const r = w.monsterRadius(b) * 1.35 + 2 * Math.sin(w.t * 5);
      warn.fillStyle(tint, 0.25).fillCircle(w.mx[b] ?? 0, w.my[b] ?? 0, r);
      warn.lineStyle(3, tint, 0.95).strokeCircle(w.mx[b] ?? 0, w.my[b] ?? 0, r);
    }
    for (let k = 0; k < TELEGRAPH_CAPACITY; k++) {
      const left = enc.tleft[k] ?? 0;
      if (left <= 0) continue;
      const r = enc.tr[k] ?? 0;
      const p = 1 - left / Math.max(0.001, enc.tmax[k] ?? 1);
      warn.fillStyle(0xf87171, 0.12 + 0.2 * p).fillCircle(enc.tx[k] ?? 0, enc.ty[k] ?? 0, r * p);
      warn.lineStyle(1, 0xf87171, 0.9).strokeCircle(enc.tx[k] ?? 0, enc.ty[k] ?? 0, r);
    }

    // Đường lao của tinh anh và boss: dải đỏ đầy dần, đầy là lao.
    w.eliteMoves.eachLane((x, y, angle, length, half, p) => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const strip = (to: number) =>
        [
          [0, -half],
          [to, -half],
          [to, half],
          [0, half],
        ].map(
          ([a = 0, b = 0]) => new Phaser.Math.Vector2(x + a * cos - b * sin, y + a * sin + b * cos),
        );
      warn.fillStyle(0xf87171, 0.14).fillPoints(strip(length), true);
      warn.fillStyle(0xf87171, 0.24).fillPoints(strip(length * p), true);
      warn.lineStyle(1, 0xf87171, 0.9).strokePoints(strip(length), true, true);
    });

    if (enc.special && enc.special !== this.bossLoaded) {
      this.bossLoaded = enc.special;
      this.needFx(bossFxKeys(w));
    }
    this.bossFx.update(warn);

    // Cơ chế riêng của giới (T28)
    const hz = w.hazards;
    const mech = hz.mech;
    if (mech?.kind === "poisonPools") {
      for (let k = 0; k < hz.poolCount; k++) {
        const x = hz.poolX[k] ?? 0;
        const y = hz.poolY[k] ?? 0;
        const pulse = 0.18 + 0.06 * Math.sin(w.t * 3 + k);
        warn.fillStyle(0x65a30d, pulse).fillCircle(x, y, mech.radius);
        warn.lineStyle(1, 0xa3e635, 0.6).strokeCircle(x, y, mech.radius);
      }
      if (hz.standSec > 0) {
        const p = Math.min(1, hz.standSec / Math.max(0.01, mech.graceSec));
        warn.lineStyle(2, p >= 1 ? 0xef4444 : 0xa3e635, 0.9).strokeCircle(w.px, w.py, 14 + 6 * p);
      }
    } else if (mech?.kind === "rifts") {
      for (let k = 0; k < hz.riftCount; k++) {
        const open = (hz.riftLife[k] ?? 0) > 0;
        const x = hz.riftX[k] ?? 0;
        const y = hz.riftY[k] ?? 0;
        // Vòng dưới đất là vùng kéo thật; cổng chỉ để dễ nhận ra.
        const gate = this.riftSprites[k];
        gate?.setVisible(open).setPosition(x, y + mech.radius / 2);
        // Tháp sang giới này giữa trận thì hình cổng tới sau.
        if (gate && !gate.anims.currentAnim && this.anims.exists(RIFT_FX))
          this.startFx(gate, RIFT_FX, RIFT_FX_RADIUS);
        if (!open) continue;
        const spin = w.t * 4 + k;
        warn.fillStyle(0x581c87, 0.35).fillCircle(x, y, mech.radius);
        warn
          .lineStyle(2, 0xc084fc, 0.9)
          .strokeCircle(x, y, mech.radius * (0.8 + 0.2 * Math.sin(spin)));
      }
    } else if (mech?.kind === "tide") {
      warn.lineStyle(6, 0xdc2626, 0.35).strokeCircle(0, 0, hz.tideRadius + 3);
      warn.lineStyle(2, 0xfca5a5, 0.8).strokeCircle(0, 0, hz.tideRadius);
    }
    this.syncMechanic(warn);
    this.syncRoot(warn);
    this.worldFx.update(cam);

    // Hiệu ứng trúng đòn
    w.fx.drain((kind, x, y, size) => {
      const key = this.fxKeyByIndex[kind];
      if (!key) return;
      const s = this.playOnce(key, x, y, Math.max(12, size));
      // Đòn nện của boss phủ mặt đất: nằm dưới tu sĩ, kèm rung màn hình.
      if (!key.startsWith(BOSS_SLAM)) return;
      s?.setDepth(7);
      this.bossFx.shake(3 + size / 28);
    });
    w.selfFx.drain((kind, x, y, size) => {
      const key = this.fxKeyByIndex[kind];
      const s = key ? this.playOnce(key, x, y, size) : null;
      if (s) this.selfShots.add(s);
    });
    for (const s of this.selfShots)
      if (s.visible) s.setPosition(w.px, w.py - (s.getData("up") as number));
      else this.selfShots.delete(s);

    // Số sát thương: bay lên rồi tắt, tối đa maxDamageNumbers cái cùng lúc.
    w.damageNumbers.drain((x, y, value, crit, matchup) => {
      audio.play(crit ? "chi-mang" : "trung");
      if (crit) this.worldFx.crit(x, y);
      const t = this.numbers[this.numberNext];
      this.numberLife[this.numberNext] = NUMBER_LIFE;
      this.numberNext = (this.numberNext + 1) % this.numbers.length;
      if (!t) return;
      t.setText(String(Math.max(1, Math.round(value))))
        .setPosition(x, y)
        .setTint(crit ? 0xf3d98b : MATCHUP_TINT[matchup])
        .setScale(crit ? 3 : 2)
        .setVisible(true)
        .setAlpha(1);
    });
    for (let k = 0; k < this.numbers.length; k++) {
      const life = this.numberLife[k] ?? 0;
      if (life <= 0) continue;
      const t = this.numbers[k];
      const next = life - dt;
      this.numberLife[k] = next;
      if (!t) continue;
      if (next <= 0) t.setVisible(false);
      else t.setY(t.y - 36 * dt).setAlpha(Math.min(1, next / (NUMBER_LIFE * 0.4)));
    }
  }
}

/** Mất ít hơn chừng này giây cháy thì coi là do cháy, không phải trúng đòn. */
const BURN_FLASH_SEC = 0.1;

const rootColor = (id: ElementId | undefined): number =>
  Number.parseInt((ELEMENTS.find((e) => e.id === id)?.color ?? "#ffffff").slice(1), 16);

/** Số sát thương: cam khi thần thông khắc hệ yêu thú, xám khi bị khắc. */
const MATCHUP_TINT = {
  counters: 0xff9d3c,
  clash: 0xff9d3c,
  neutral: 0xffffff,
  countered: 0x8b93a3,
} as const;

const ITEM_TEXTURE: Readonly<Record<number, string>> = {
  [Item.Heal]: "item-heal",
  [Item.Magnet]: "item-magnet",
  [Item.Bomb]: "item-bomb",
  [Item.Chest]: "item-chest",
  [Item.BossChest]: "item-boss-chest",
};

const RIFT_FX_RADIUS = 34;

interface FxMeta {
  loop: boolean;
  fps: number;
  frames: number;
  /** Chỉ có ở hiệu ứng gói gọn: từ điểm đặt tới mép hình, pixel. */
  reach?: number;
  frameSize: [number, number];
  pivot: [number, number];
}

/** Phóng hiệu ứng pixelfx (khung thường 100 đến 260 px) cho vừa bán kính đòn trong trận. */
function fitScale(sprite: Phaser.GameObjects.Sprite, radius: number): number {
  const size = Math.max(sprite.frame.width, sprite.frame.height) || 1;
  return Math.min(1, Math.max(0.12, (radius * 2.6) / size));
}

/** Xoay hình vốn hướng sang phải; quay sang trái thì lật dọc để phần trên vẫn ở trên. */
function aim(
  s: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite,
  angle: number,
  originY: number,
): void {
  const left = Math.cos(angle) < 0;
  s.setRotation(angle)
    .setFlipY(left)
    .setOrigin(s.originX, left ? 1 - originY : originY);
}
