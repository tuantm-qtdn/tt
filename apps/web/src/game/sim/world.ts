import {
  AFFINITY,
  characterCombatElement,
  combatElement,
  type CombatElement,
  damageAfterArmor,
  elementMatchup,
  type ElementId,
  type ActiveSkill,
  applyChoice,
  banish,
  type Catalog,
  type Character,
  type ChestOutcome,
  effectiveSkillStats,
  FX_MANIFEST,
  GAME_DATA,
  type GameData,
  hitDamage,
  type LevelUpChoice,
  computeStats,
  type ModeRules,
  modeZone,
  NORMAL_RULES,
  type PlayerRunStats,
  makeCatalog,
  type Monster,
  openChest,
  pickSpawn,
  reroll,
  Rng,
  rollLevelUpChoices,
  startingSkills,
  type Tempo,
  TEMPOS,
  type RunModifiers,
  type RunResult,
  runModifiers,
  type RunSkillState,
  type SkillBoost,
  type SkillStats,
  spawnBudget,
  TOWER,
  towerDoors,
  type TowerDoor,
  type TowerFloor,
  towerFloorAt,
  towerHeight,
  towerZone,
  xpToNext,
  type Zone,
} from "@tt/shared";
import { Arsenal, MAX_SLOTS } from "./arsenal.ts";
import { Awakening } from "./awakening.ts";
import { Procs } from "./procs.ts";
import { DaoSeeds } from "./dao-seeds.ts";
import { EliteMoves } from "./elite-moves.ts";
import { Encounters, TRAIT_BIT } from "./encounters.ts";
import { Fortunes } from "./fortunes.ts";
import { Pets } from "./pets.ts";
import { Hazards } from "./hazards.ts";
import { DamageQueue, FxQueue } from "./events.ts";
import { Obstacles } from "./obstacles.ts";
import { SpatialHash } from "./spatial-hash.ts";

export interface RunStart {
  readonly seed: string;
  readonly zoneId: string;
  readonly characterId: string;
  /** Kích thước khung nhìn theo pixel trận, để sinh yêu thú ngay ngoài màn hình. */
  readonly viewW: number;
  readonly viewH: number;
  /** Chỉ số server trả ở POST /runs. Bỏ trống thì dùng chỉ số gốc (chơi thử không lưu). */
  readonly stats?: PlayerRunStats | undefined;
  /** Quy tắc chế độ chơi server trả ở POST /runs. Bỏ trống là Lịch luyện. */
  readonly rules?: ModeRules | undefined;
}

export const GEM_CAPACITY = 600;
const ELITE_HEADROOM = 32;
const SCRATCH = 64;
const TAU = Math.PI * 2;
/** Trong phòng tháp, yêu thú không ra gần người chơi hơn mức này. */
const SPAWN_GAP = 170;
/** Hút máu hồi tối đa phần này của sinh lực mỗi giây. */
const LIFESTEAL_PER_SEC = 0.05;
/** Riêng thần thông hút máu chỉ được dùng ngần này trong mức trần trên. */
const LEECH_PER_SEC = 0.01;

/** Trạng thái một viên linh khí. */
const Gem = { Free: 0, Idle: 1, Flying: 2 } as const;

/** Thứ có hệ gốc, có thể kèm hệ ngoài ngũ hành. */
type Elemental = Parameters<typeof combatElement>[0];

/**
 * Mô phỏng trận survivors, chạy theo bước cố định và không phụ thuộc Phaser (mục 2.8).
 * Mọi thực thể nằm trong mảng cấp phát sẵn (struct of arrays); một bước không tạo object mới.
 * Phaser chỉ đọc các mảng này để vẽ.
 */
export class World {
  readonly data: GameData;
  /** Giới đang đánh; leo tháp thì đổi khi sang trọng mới. */
  zone: Zone;
  readonly rules: ModeRules;
  readonly monsterTypes: readonly Monster[];
  private readonly monsterById: ReadonlyMap<string, Monster>;
  private readonly typeIndex: ReadonlyMap<string, number>;
  readonly cat: Catalog;
  readonly character: Character;
  /** Hệ của tu sĩ: khắc hay bị khắc với từng yêu thú. */
  readonly element: CombatElement;
  private readonly rngSpawn: Rng;
  readonly rngMisc: Rng;
  readonly rngCombat: Rng;
  /** Nhánh riêng cho Đạo chủng: có hay không thì yêu thú, đồ rơi vẫn ra như cũ. */
  readonly rngDao: Rng;
  /** Nhánh riêng cho linh sủng, cùng lý do. */
  readonly rngPet: Rng;
  /** Công pháp tự kích hoạt. */
  readonly rngProc: Rng;
  private readonly rngLevel: Rng;
  private readonly rngChest: Rng;
  readonly spawnRadius: number;
  /** Bán kính yêu thú lớn nhất: phần nới thêm khi tìm yêu thú chạm vào một vùng. */
  readonly maxMonsterRadius: number;
  readonly viewW: number;
  readonly viewH: number;

  // Thần thông
  skills: RunSkillState;
  mods: RunModifiers;
  readonly arsenal: Arsenal;
  readonly encounters: Encounters;
  readonly eliteMoves: EliteMoves;
  readonly fortunes: Fortunes;
  readonly dao: DaoSeeds;
  readonly procs: Procs;
  readonly awakening: Awakening;
  readonly pets: Pets;
  obstacles: Obstacles;
  hazards: Hazards;
  /** Lựa chọn đang hiện trên bảng lên cấp; null là không mở bảng. */
  levelUp: LevelUpChoice[] | null = null;
  readonly damageBySkill = new Map<string, number>();
  bonusSpiritStones = 0;
  readonly fx = new FxQueue(64);
  /** Hiệu ứng quanh tu sĩ, đi theo tu sĩ tới khi hết. */
  readonly selfFx = new FxQueue(8);
  readonly damageNumbers: DamageQueue;
  private readonly fxKeys: ReadonlyMap<string, number> = new Map(
    FX_MANIFEST.map((f, i) => [f.key, i]),
  );

  /** Giây thật đã mô phỏng: hồi chiêu, bất tử, cơ chế giới tính theo số này. */
  t = 0;
  steps = 0;
  /** Đồng hồ trận: đợt yêu thú, tinh anh, linh đàn, boss. Bằng `t` khi không tăng tốc. */
  clock = 0;
  /** Số bước đồng hồ trận chạy dư ra nhờ tăng tốc. */
  private extraSteps = 0;
  /** Bậc tốc độ người chơi chọn, chỉ số trong TEMPOS. */
  tempo = 0;
  /** Bậc đang có hiệu lực: tới boss thì luôn là x1. */
  pace: Tempo = TEMPOS[0];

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
  elitesKilled = 0;
  bossKilled = false;
  chestsOpened = 0;
  hitsTaken = 0;
  /** Đan hồi máu đã nhặt (Đạo tâm "không nhặt đan"). */
  healsPicked = 0;
  dead = false;
  timeUp = false;
  /** Kết thúc trận; null là đang đánh. */
  status: RunResult["status"] | null = null;

  /** Tầng tháp đang đánh, hoặc sắp vào khi đang nghỉ; null là chế độ khác. */
  floor: TowerFloor | null = null;
  private readonly seed: string;
  /** Mã các cửa đã chọn, theo thứ tự gặp. */
  doors: readonly string[] = [];
  /** Các cửa đang chờ chọn; null là không chờ. Đang chờ thì tầng kế chưa bắt đầu. */
  doorOffer: readonly TowerDoor[] | null = null;
  /** Thưởng của các cửa đã qua (%), giữ tới hết lượt leo. */
  readonly doorGift = { might: 0, maxHp: 0, cooldown: 0, area: 0 };
  /** Giây thật đã đánh ở tầng này. */
  private floorPlaySec = 0;
  private stormIn = 0;
  /** Cửa Cấm Hồi: máu không được vượt mức này. */
  private hpCap = Infinity;
  /** Số tầng đã vượt tính từ chân tháp, gồm cả tầng bay qua. */
  floorsCleared = 0;
  /** Tháp ấn đã nhận ở các tầng đã qua. */
  seals = 0;
  /** Giây còn lại của lúc bay lên tầng kế; màn trận vẽ hoạt ảnh theo số này. */
  rising = 0;
  /** Yêu thú thường đã sinh ở tầng này. */
  floorSpawned = 0;
  /** Giây còn nghỉ trước khi tầng kế bắt đầu. */
  floorBreak = 0;
  private floorSec = 0;
  private floorBossOut = false;
  /** Thông báo ngắn cho HUD; Phaser đọc rồi xóa. */
  notice: string | null = null;

  // Yêu thú
  readonly capacity: number;
  readonly mx: Float32Array;
  readonly my: Float32Array;
  readonly mhp: Float32Array;
  readonly mtype: Uint8Array;
  readonly malive: Uint8Array;
  readonly mflip: Int8Array;
  /** Bit thuộc tính tinh anh (TRAIT_BIT). */
  readonly mtraits: Uint8Array;
  /** Nhân tốc độ riêng (tinh anh nhanh, boss theo pha). */
  readonly mspeed: Float32Array;
  /** Nhân sát thương chạm theo đợt sinh. */
  readonly mdmg: Float32Array;
  /** Khiên còn lại, hấp thụ sát thương trước máu. */
  readonly mshield: Float32Array;
  /** Giây choáng còn lại (thiên phú Lôi tu). */
  readonly mstun: Float32Array;
  // Chậm và cháy do thần thông (SkillRider).
  private readonly mslow: Float32Array;
  private readonly mslowSec: Float32Array;
  private readonly mburn: Float32Array;
  readonly mburnSec: Float32Array;
  private readonly mburnBy: (string | null)[];
  /** Chiêu vừa làm chậm hoặc choáng con này; chỉ để vẽ. */
  private readonly mmark: (string | null)[];
  /** 1 nếu là phân thân hoặc yêu thú boss gọi ra: không tính vào số diệt, không thả đồ. */
  readonly mminion: Uint8Array;
  /** Máu lúc sinh ra, trần khi được cơ chế giới hồi máu. */
  private readonly mfull: Float32Array;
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

  /** Chỉ số gốc của trận: từ server hoặc mặc định. */
  readonly baseStats: PlayerRunStats;
  // Thiên phú Thần phẩm (mục 1.5).
  private talentFirstCrit = false;
  private firstHitDone = false;
  // Thiên phú và bí thuật (mục 1.6) cộng dồn.
  private readonly lowHpMight: { below: number; value: number }[] = [];
  private readonly healPerKills: { every: number; value: number }[] = [];
  private readonly revives: number[] = [];
  // Thiên phú tu sĩ (mục 1.8b).
  private readonly damageTakenMult: number;
  private readonly stun: { chance: number; sec: number } | null;
  /** Thiên phú Thủy tu và Băng tu: hệ số sát thương thần thông khi đang đi, khi đánh con bị chậm. */
  private readonly flowMult: number;
  private readonly chillMult: number;
  private walking = false;
  /** Thiên phú Hỗn Độn tu: hệ số sát thương theo số hệ khác nhau trong các ô thần thông. */
  private myriadMult = 1;
  /** Nhân hồi máu khi nhặt đan trên đất; 0 là không nhặt được (Ma tu). */
  readonly healPickupMult: number;
  private readonly regenPct: number;
  private readonly lifesteal: number;
  /** Phần hút máu còn được hồi; đầy lại theo thời gian nên hút máu không thành bất tử. */
  private stealLeft = 0;
  private leechLeft = 0;
  /** Cương khí hộ thể: 1 là đang có, 0 là đang tụ lại trong wardTimer giây. */
  ward = 0;
  private wardTimer = 0;

  private readonly hash: SpatialHash;
  private readonly scratch = new Int32Array(SCRATCH);

  constructor(start: RunStart, data: GameData = GAME_DATA) {
    this.data = data;
    const baseZone = data.zones.find((z) => z.id === start.zoneId);
    if (!baseZone) throw new RangeError(`không có giới "${start.zoneId}"`);
    this.rules = start.rules ?? NORMAL_RULES;
    const zone = start.rules ? modeZone(baseZone, start.rules) : baseZone;
    this.seed = start.seed;
    // Lượt leo nào cũng từ chân tháp, bất kể giới ghi trong trận.
    this.zone = this.rules.tower ? modeZone(towerZone(data.zones, 1), this.rules) : zone;
    if (this.rules.tower) this.floor = towerFloorAt(data.zones, 1, null, this.rules.perks);
    this.obstacles = new Obstacles(this.zone.id, this.floor ? TOWER.roomRadius : undefined);
    this.monsterTypes = data.monsters;
    this.monsterById = new Map(data.monsters.map((m) => [m.id, m]));
    this.typeIndex = new Map(data.monsters.map((m, i) => [m.id, i]));
    const character = data.characters.find((c) => c.id === start.characterId);
    if (!character) throw new RangeError(`không có tu sĩ "${start.characterId}"`);
    this.character = character;
    this.element = characterCombatElement(character, data.activeSkills);
    this.cat = makeCatalog(data);
    const root = Rng.fromSeed(start.seed);
    this.rngSpawn = root.fork("spawn");
    this.rngMisc = root.fork("misc");
    this.rngCombat = root.fork("combat");
    this.rngDao = root.fork("dao");
    this.rngPet = root.fork("pet");
    this.rngProc = root.fork("proc");
    this.rngLevel = root.fork("levelup");
    this.rngChest = root.fork("chest");
    this.viewW = start.viewW;
    this.viewH = start.viewH;
    this.spawnRadius = Math.hypot(start.viewW / 2, start.viewH / 2) + 32;
    this.damageNumbers = new DamageQueue(data.runRules.maxDamageNumbers);

    const p = data.runRules.player;
    this.baseStats = start.stats ?? computeStats({ realmLevel: 0, buffs: [] }, data);
    for (const id of this.baseStats.talents) {
      const e = data.godTalents.find((t) => t.id === id)?.effect;
      if (!e) continue;
      if (e.kind === "firstHitCrit") this.talentFirstCrit = true;
      else if (e.kind === "lowHpMight") this.lowHpMight.push({ below: e.below, value: e.value });
      else if (e.kind === "revive") this.revives.push(e.hpPct);
      else if (e.kind === "healPerKills")
        this.healPerKills.push({ every: e.every, value: e.value });
    }
    const startPassives: { id: string; level: number }[] = [];
    for (const e of this.baseStats.secrets) {
      if (e.kind === "lowHpMight") this.lowHpMight.push({ below: e.below, value: e.value });
      else if (e.kind === "revive") this.revives.push(e.hpPct);
      else if (e.kind === "healPerKills")
        this.healPerKills.push({ every: e.every, value: e.value });
      else if (e.kind === "passive") {
        const have = startPassives.find((x) => x.id === e.passive);
        if (have) have.level = Math.max(have.level, e.level);
        else startPassives.push({ id: e.passive, level: e.level });
      }
    }
    const ct = character.talent;
    this.damageTakenMult = ct.kind === "tank" ? 1 - ct.damageTakenPct / 100 : 1;
    this.stun = ct.kind === "stun" ? { chance: ct.chance / 100, sec: ct.sec } : null;
    this.flowMult = ct.kind === "flow" ? 1 + ct.pct / 100 : 1;
    this.chillMult = ct.kind === "chill" ? 1 + ct.pct / 100 : 1;
    this.healPickupMult =
      ct.kind === "bloodPact"
        ? 0
        : (ct.kind === "pickupHeal" ? ct.mult : 1) * (1 + this.baseStats.healPct / 100);
    this.ward = this.baseStats.wardSec > 0 ? 1 : 0;
    this.pendingLevelUps = this.baseStats.startPicks;
    this.regenPct = ct.kind === "regenPct" ? ct.pct / 100 : 0;
    this.lifesteal = this.baseStats.lifesteal + (ct.kind === "bloodPact" ? ct.lifesteal : 0);
    this.maxHp = this.baseStats.maxHp;
    this.hp = this.baseStats.maxHp;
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
    this.mtraits = new Uint8Array(cap);
    this.mspeed = new Float32Array(cap);
    this.mdmg = new Float32Array(cap);
    this.mshield = new Float32Array(cap);
    this.mminion = new Uint8Array(cap);
    this.mfull = new Float32Array(cap);
    this.mstun = new Float32Array(cap);
    this.mslow = new Float32Array(cap);
    this.mslowSec = new Float32Array(cap);
    this.mburn = new Float32Array(cap);
    this.mburnSec = new Float32Array(cap);
    this.mburnBy = new Array<string | null>(cap).fill(null);
    this.mmark = new Array<string | null>(cap).fill(null);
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

    this.maxMonsterRadius = data.monsters.reduce((m, x) => Math.max(m, x.radius), 0);
    this.hash = new SpatialHash(cap, Math.max(32, this.maxMonsterRadius * 2));

    this.arsenal = new Arsenal(this);
    this.eliteMoves = new EliteMoves(this, cap);
    this.encounters = new Encounters(this, root.fork("boss"));
    this.fortunes = new Fortunes(this, root.fork("fortune"));
    this.dao = new DaoSeeds(this, this.baseStats.daoSeeds);
    this.procs = new Procs(this, this.baseStats.procs ?? []);
    this.awakening = new Awakening(this, this.baseStats.spiritRoot ?? [], root.fork("root"));
    this.pets = new Pets(this, this.baseStats.pets);
    if (this.dao.rebirthPct > 0) this.revives.push(this.dao.rebirthPct);
    this.hazards = new Hazards(this, root.fork("hazard"));
    const rules = data.runRules;
    this.skills = {
      // Thần thông khởi đầu của tu sĩ, của công pháp chủ tu.
      actives: startingSkills(character.startSkill, this.baseStats)
        .filter((s) => this.cat.actives.has(s.id))
        .slice(0, MAX_SLOTS),
      // Bí thuật kiểu bị động: vào trận đã có, cấp theo tầng công pháp.
      passives: startPassives
        .filter((x) => this.cat.passives.has(x.id))
        .slice(0, rules.maxPassiveSkills),
      banished: [],
      rerollsLeft: rules.baseRerolls + this.baseStats.extraRerolls,
      banishesLeft: rules.baseBanishes + this.baseStats.extraBanishes,
      luck: 0,
      extraChoices: this.baseStats.extraChoices,
      // Công pháp phụ tu, pháp bảo và tâm pháp ảnh hưởng thứ gặp khi lên cấp.
      unlocked: [...this.baseStats.poolSkills, ...this.baseStats.extraSkills],
      favoredElement: this.baseStats.favoredElement,
      spiritRoot: this.baseStats.spiritRoot ?? [],
    };
    this.mods = runModifiers(this.skills, this.cat, character);
    this.applySkills();
  }

  /** Tính lại chỉ số trận và thần thông sau mỗi thay đổi (lên cấp, dung hợp). */
  refreshStats(): void {
    this.applySkills();
  }

  private applySkills(): void {
    const p0 = this.data.runRules.player;
    const mods = runModifiers(this.skills, this.cat, this.character);
    // Giáp và hồi máu của bị động là số phẳng cho 100 sinh lực; nhân theo sinh lực gốc để giới sau
    // chúng vẫn có ích như ở giới đầu.
    const body = this.baseStats.maxHp / p0.baseHp;
    mods.armor *= body;
    mods.regen *= body;
    if (this.encounters) mods.might += this.encounters.buffMight;
    mods.might += this.fortunes?.might ?? 0;
    mods.might += this.baseStats.damagePct + this.dao.might + (this.procs?.might ?? 0);
    for (const [k, v] of Object.entries(this.baseStats.mods) as [keyof RunModifiers, number][])
      mods[k] += v;
    const gift = this.doorGift;
    mods.might += gift.might;
    mods.maxHp += gift.maxHp;
    mods.cooldown += gift.cooldown;
    mods.area += gift.area;
    this.mods = mods;
    const p = this.data.runRules.player;
    const ratio = this.maxHp > 0 ? this.hp / this.maxHp : 1;
    this.maxHp = this.baseStats.maxHp * (1 + mods.maxHp / 100);
    this.hp = Math.min(this.maxHp, this.maxHp * ratio);
    this.moveSpeed = p.moveSpeed * (1 + (mods.moveSpeed + this.pace.moveSpeedPct) / 100);
    this.magnet = p.magnet * (1 + mods.magnet / 100);
    this.skills = { ...this.skills, luck: mods.luck };
    const skills: (ActiveSkill | null)[] = [];
    const stats: (SkillStats | null)[] = [];
    for (let s = 0; s < MAX_SLOTS; s++) {
      const owned = this.skills.actives[s];
      const def = owned ? this.cat.actives.get(owned.id) : undefined;
      skills.push(def ?? null);
      stats.push(
        def && owned
          ? effectiveSkillStats(
              def,
              owned.level,
              mods,
              this.character,
              this.level,
              this.boostOf(def.id),
            )
          : null,
      );
    }
    this.arsenal.setSlots(skills, stats);
    const talent = this.character.talent;
    if (talent.kind === "myriad") {
      const kinds = new Set(skills.flatMap((s) => (s ? [combatElement(s)] : [])));
      this.myriadMult = 1 + (kinds.size * talent.pct) / 100;
    }
  }

  /** Nhánh đột phá của công pháp mang thần thông này. */
  boostOf(skillId: string): SkillBoost | undefined {
    return this.baseStats.skillBoosts?.find((b) => b.id === skillId);
  }

  fxIndex(key: string): number {
    return this.fxKeys.get(key) ?? -1;
  }

  queryMonsters(x: number, y: number, r: number, out: Int32Array): number {
    return this.hash.query(x, y, r, out);
  }

  /** Chiêu gây chậm hoặc choáng, và chiêu gây cháy, đang có trên yêu thú i. */
  markSkill(i: number): ActiveSkill | undefined {
    return this.cat.actives.get(this.mmark[i] ?? "");
  }
  burnSkill(i: number): ActiveSkill | undefined {
    return this.cat.actives.get(this.mburnBy[i] ?? "");
  }

  monsterRadius(i: number): number {
    return this.monsterTypes[this.mtype[i] ?? 0]?.radius ?? 0;
  }

  /** Hệ số thêm cho một đòn: công pháp công kích cùng hệ, thiên phú và bí thuật khi máu thấp. */
  private hitExtra(element: ElementId): number {
    let pct = this.baseStats.elementDamage[element] ?? 0;
    for (const l of this.lowHpMight) if (this.hp < this.maxHp * l.below) pct += l.value;
    return (1 + pct / 100) * (1 + this.pace.damagePct / 100) * this.hazards.might();
  }

  /** Hệ của yêu thú i lúc này; boss nhiều hệ thì theo thanh máu đang đánh. */
  elementOf(i: number): CombatElement {
    if (i === this.encounters.bossIndex) return this.encounters.bossElement;
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    return m ? combatElement(m) : combatElement(this.zone);
  }

  /** Thần thông ở ô `slot` đánh trúng yêu thú i. */
  hitMonster(i: number, slot: number, knockback: number): void {
    if (!this.malive[i]) return;
    const skill = this.arsenal.slotSkill[slot];
    const st = this.arsenal.slotStats[slot];
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    if (!skill || !st || !m) return;
    const hit = hitDamage(this.rngCombat, {
      atk: this.baseStats.atk,
      coefficient: st.damage,
      monsterDef: m.def,
      skillElement: combatElement(skill),
      monsterElement: this.elementOf(i),
      crit: this.talentFirstCrit && !this.firstHitDone ? 100 : this.baseStats.crit,
      critDmg: this.baseStats.critDmg,
      extra:
        this.hitExtra(skill.element) *
        this.myriadMult *
        (this.walking ? this.flowMult : 1) *
        (this.isSlowed(i) ? this.chillMult : 1) *
        AFFINITY[elementMatchup(this.element, this.elementOf(i))].dealt *
        (m.tier === "normal"
          ? 1
          : (1 + this.baseStats.bossDamage / 100) *
            (1 + (this.boostOf(skill.id)?.bossPct ?? 0) / 100)),
    });
    this.firstHitDone = true;
    const crit = hit.crit;
    const damage = this.throughShield(i, hit.damage);
    this.mhp[i] = (this.mhp[i] ?? 0) - damage;
    if (this.lifesteal > 0) this.steal((damage * this.lifesteal) / 100);
    if (this.stun && m.tier !== "boss" && this.rngCombat.chance(this.stun.chance))
      if (this.floor) this.stunMonster(i, this.stun.sec);
      else this.mstun[i] = this.stun.sec;
    this.damageBySkill.set(skill.id, (this.damageBySkill.get(skill.id) ?? 0) + damage);
    const x = this.mx[i] ?? 0;
    const y = this.my[i] ?? 0;
    this.damageNumbers.push(
      x,
      y - m.radius,
      damage,
      crit,
      elementMatchup(combatElement(skill), this.elementOf(i)),
    );
    this.awakening.onHit(i, damage, crit);
    if (skill.rider) this.ride(i, skill, damage, m.tier === "boss");
    if (skill.hit) {
      if (this.arsenal.takeHitFx()) this.fx.push(this.fxIndex(skill.hit), x, y, 18);
    } else if (skill.kind === "homing" && skill.fx)
      this.fx.push(this.fxIndex(skill.fx), x, y, Math.max(st.area, skill.technique ? 16 : 0));
    if (knockback > 0 && !this.eliteMoves.acting(i)) {
      const dx = x - this.px;
      const dy = y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      this.mx[i] = x + (dx / d) * knockback;
      this.my[i] = y + (dy / d) * knockback;
    }
    if ((this.mhp[i] ?? 0) <= 0) this.killMonster(i);
  }

  /** Hút máu, mọi nguồn chung một mức trần mỗi giây. Trả phần trần đã dùng. */
  private steal(amount: number): number {
    const heal = Math.min(this.stealLeft, amount);
    this.stealLeft -= heal;
    this.hp = Math.min(this.maxHp, this.hp + heal);
    return heal;
  }

  /** Hiệu ứng kèm của đòn: chậm, choáng, cháy, hút máu. Đòn sau làm mới, không cộng dồn. */
  private ride(i: number, skill: ActiveSkill, damage: number, boss: boolean): void {
    const r = skill.rider;
    if (!r) return;
    switch (r.kind) {
      case "slow": {
        this.slowMonster(i, boss ? r.pct / 2 : r.pct, r.sec);
        this.mmark[i] = skill.id;
        break;
      }
      case "stun":
        if (!boss && this.rngCombat.chance(r.chance / 100)) {
          this.stunMonster(i, r.sec);
          this.mmark[i] = skill.id;
        }
        break;
      case "burn": {
        this.burnMonster(i, (damage * r.pct) / 100 / r.sec, r.sec, skill.id);
        break;
      }
      case "leech":
        this.leechLeft -= this.steal(Math.min(this.leechLeft, (damage * r.pct) / 100));
        break;
    }
  }

  /** Thiêu đốt `dps` máu mỗi giây trong `sec` giây; đang cháy mạnh hơn thì giữ nguyên. */
  burnMonster(i: number, dps: number, sec: number, by: string): void {
    if (!this.malive[i]) return;
    const now = (this.mburnSec[i] ?? 0) > 0 ? (this.mburn[i] ?? 0) : 0;
    if (dps < now) return;
    this.mburn[i] = dps;
    this.mburnSec[i] = sec;
    this.mburnBy[i] = by;
  }

  /** Làm chậm `pct`% trong `sec` giây; lấy mức chậm nặng nhất đang có. */
  slowMonster(i: number, pct: number, sec: number): void {
    const now = (this.mslowSec[i] ?? 0) > 0 ? (this.mslow[i] ?? 0) : 0;
    this.mslow[i] = Math.max(now, pct / 100);
    this.mslowSec[i] = Math.max(this.mslowSec[i] ?? 0, sec);
  }

  private burnMonsters(dt: number): void {
    for (let i = 0; i < this.capacity; i++) {
      const left = this.mburnSec[i] ?? 0;
      if (left <= 0 || !this.malive[i]) continue;
      this.mburnSec[i] = left - dt;
      const damage = (this.mburn[i] ?? 0) * Math.min(dt, left);
      const by = this.mburnBy[i];
      if (by) this.damageBySkill.set(by, (this.damageBySkill.get(by) ?? 0) + damage);
      this.mhp[i] = (this.mhp[i] ?? 0) - damage;
      if ((this.mhp[i] ?? 0) <= 0) this.killMonster(i);
    }
  }

  /** Khiên tinh anh hút một phần sát thương; trả phần còn lại. */
  private throughShield(i: number, damage: number): number {
    if (this.encounters.moves.hidden && i === this.encounters.bossIndex) return 0;
    const shield = this.mshield[i] ?? 0;
    if (shield <= 0) return damage;
    const absorbed = Math.min(shield, damage * 0.7);
    this.mshield[i] = shield - absorbed;
    return damage - absorbed;
  }

  /** Linh sủng đánh trúng yêu thú i; trả sát thương đã gây. */
  petHit(i: number, petId: string, by: Elemental, coefficient: number): number {
    return this.sideHit(this.rngPet, i, petId, by, coefficient);
  }

  /** Đòn không phải thần thông của tu sĩ: không hút máu, không kích thiên phú. */
  sideHit(rng: Rng, i: number, source: string, by: Elemental, coefficient: number): number {
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    if (!this.malive[i] || !m) return 0;
    const { damage: raw, crit } = hitDamage(rng, {
      atk: this.baseStats.atk,
      coefficient: coefficient * Math.max(0, 1 + this.mods.might / 100),
      monsterDef: m.def,
      skillElement: combatElement(by),
      monsterElement: this.elementOf(i),
      crit: this.baseStats.crit,
      critDmg: this.baseStats.critDmg,
      extra:
        (1 + (this.baseStats.elementDamage[by.element] ?? 0) / 100) *
        (m.tier === "normal" ? 1 : 1 + this.baseStats.bossDamage / 100) *
        (1 + this.pace.damagePct / 100),
    });
    const damage = this.throughShield(i, raw);
    this.mhp[i] = (this.mhp[i] ?? 0) - damage;
    this.damageBySkill.set(source, (this.damageBySkill.get(source) ?? 0) + damage);
    this.damageNumbers.push(
      this.mx[i] ?? 0,
      (this.my[i] ?? 0) - m.radius,
      damage,
      crit,
      elementMatchup(combatElement(by), this.elementOf(i)),
    );
    if ((this.mhp[i] ?? 0) <= 0) this.killMonster(i);
    return damage;
  }

  /** Mở bảng lên cấp nếu còn lượt chưa chọn. Trả true khi bảng đang mở. */
  openLevelUp(): boolean {
    if (this.levelUp) return true;
    if (this.pendingLevelUps <= 0) return false;
    this.levelUp = rollLevelUpChoices(this.rngLevel, this.skills, this.cat);
    return true;
  }

  chooseLevelUp(index: number): boolean {
    const offered = this.levelUp;
    const choice = offered?.[index];
    if (!offered || !choice) return false;
    const r = applyChoice(this.skills, offered, choice);
    if (!r.ok) return false;
    if (choice.kind === "fallback") {
      if (choice.id === "hoi-phuc") this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3);
      else this.bonusSpiritStones += 10;
    }
    this.skills = r.value;
    this.pendingLevelUps--;
    this.levelUp = null;
    this.applySkills();
    this.openLevelUp();
    return true;
  }

  rerollLevelUp(): boolean {
    if (!this.levelUp) return false;
    const r = reroll(this.rngLevel, this.skills, this.cat);
    if (!r.ok) return false;
    this.skills = r.value.state;
    this.levelUp = r.value.choices;
    return true;
  }

  banishLevelUp(index: number): boolean {
    const offered = this.levelUp;
    const choice = offered?.[index];
    if (!offered || !choice) return false;
    const r = banish(this.rngLevel, this.skills, offered, choice.id, this.cat);
    if (!r.ok) return false;
    this.skills = r.value.state;
    this.levelUp = r.value.choices;
    return true;
  }

  /** Mở rương (từ tinh anh, boss ở T09): ưu tiên dung hợp. */
  openChest(): ChestOutcome {
    const out = openChest(this.rngChest, this.skills, this.cat);
    this.skills = out.state;
    this.applySkills();
    return out;
  }

  /** Mở rương trên đất. Rương boss mở xong thì thắng trận. */
  collectChest(boss: boolean): void {
    this.chestsOpened++;
    const first = this.chestText(this.openChest());
    this.notice =
      !boss && this.dao.chestAgain() ? `${first} · ${this.chestText(this.openChest())}` : first;
    // Thiên kiếp vô tận không kết thúc khi hạ boss: sống tiếp tới khi chết hoặc rút lui.
    if (boss && !this.rules.endless && !this.floor) this.status = "victory";
  }

  private chestText(out: ChestOutcome): string {
    if (out.kind === "fused")
      return `Hợp kích: ${this.cat.actives.get(out.fusion.result)?.name ?? out.fusion.result}`;
    if (out.kind !== "upgraded") return "Rương: đã đạt tối đa";
    const name =
      this.cat.actives.get(out.id)?.name ?? this.cat.passives.get(out.id)?.name ?? out.id;
    return `Rương: ${name} lên cấp ${out.level}`;
  }

  /** Boss cuối đã ngã nên trận chắc thắng. Vô tận không có kết thúc thắng. */
  private get won(): boolean {
    return this.bossKilled && !this.rules.endless && !this.floor;
  }

  /** Boss tinh anh của tầng 10 vừa ngã; bước này xong là qua trọng nên không trúng đòn nữa. */
  private get topped(): boolean {
    return this.floor?.boss?.elite === true && this.floorBossOut && this.encounters.bossIndex < 0;
  }

  /** Boss vừa ngã: yêu thú còn lại tan hết, rương trên đất tự mở, trận thắng ngay. */
  private finishWin(): void {
    // Con chưa đánh thì không tính là đã diệt.
    for (let i = 0; i < this.capacity; i++) this.dismissMonster(i);
    this.encounters.openAllChests();
    this.collectChest(true);
  }

  get ended(): boolean {
    return this.status !== null;
  }

  /** Đổi tốc độ trận; có hiệu lực từ bước kế. */
  setTempo(index: number): boolean {
    if (this.status || !TEMPOS[index] || index === this.tempo) return false;
    this.tempo = index;
    return true;
  }

  /** Hết giờ chờ boss, hoặc boss Vô tận đang có mặt. */
  get bossTime(): boolean {
    return this.timeUp || (this.rules.endless && this.encounters.bossIndex >= 0);
  }

  /** Đang đánh boss: tốc độ về x1 dù người chơi chọn bậc nào. */
  get tempoHeld(): boolean {
    return this.bossTime || this.floor?.boss != null;
  }

  private updatePace(): void {
    const next = this.tempoHeld ? TEMPOS[0] : (TEMPOS[this.tempo] ?? TEMPOS[0]);
    if (next === this.pace) return;
    this.pace = next;
    this.applySkills();
  }

  /** Rút lui giữa trận: giữ những gì đã có, mất thưởng hoàn thành. */
  retreat(): void {
    if (!this.status) this.status = "retreat";
  }

  /** Kết quả gửi lên POST /runs/:id/finish (mục 2.8). */
  toResult(): RunResult {
    return {
      status: this.status ?? "retreat",
      // Trận chỉ dừng khi đã quá mốc tối đa một bước, mà server từ chối mọi số quá mốc.
      survivedSec: Math.min(this.clock, this.zone.durationSec + this.data.runRules.bossFightMaxSec),
      playSec: this.t,
      kills: this.kills,
      elitesKilled: this.elitesKilled,
      bossKilled: this.bossKilled,
      chestsOpened: this.chestsOpened,
      level: this.level,
      finalSkills: [...this.skills.actives, ...this.skills.passives].map((s) => ({
        id: s.id,
        level: s.level,
      })),
      damageBySkill: Object.fromEntries(this.damageBySkill),
      healsPicked: this.healsPicked,
      ...(this.floor ? { floorsCleared: this.floorsCleared, doors: [...this.doors] } : {}),
    };
  }

  get xpToNext(): number {
    return xpToNext(this.level, this.data.runRules);
  }

  /** Một bước mô phỏng. (ix, iy) là hướng di chuyển, độ dài tối đa 1. */
  step(dt: number, ix: number, iy: number): void {
    if (this.status) return;
    this.updatePace();
    this.steps++;
    this.extraSteps += this.pace.rate - 1;
    // Nhân thay vì cộng dồn để 54.000 bước không trôi số thực (900 thay vì 899,9999).
    this.t = Math.round(this.steps * dt * 1e6) / 1e6;
    this.clock = Math.round((this.steps + this.extraSteps) * dt * 1e6) / 1e6;
    if (!this.timeUp && this.clock >= this.zone.durationSec) this.timeUp = true;

    const len = Math.hypot(ix, iy);
    this.walking = len > 0;
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    // Kẹt giữa hai vật cản thì đứng yên tại chỗ cũ. Mặt băng (Hàn Băng Cốc) có quán tính.
    const obs = this.obstacles;
    const hz = this.hazards;
    const speed =
      this.moveSpeed * hz.playerSpeed() * this.procs.speed * this.encounters.moves.playerSpeed();
    hz.velocity(ix * speed, iy * speed, dt);
    if (obs.resolve(this.px + hz.vx * dt, this.py + hz.vy * dt, this.playerRadius)) {
      this.px = obs.x;
      this.py = obs.y;
    }
    if (ix !== 0) this.facing = ix < 0 ? -1 : 1;
    if (this.invuln > 0) this.invuln -= dt;

    const regen = this.mods.regen + this.maxHp * this.regenPct;
    if (regen > 0) this.hp = Math.min(this.maxHp, this.hp + regen * dt);
    const stealCap = this.maxHp * LIFESTEAL_PER_SEC;
    this.stealLeft = Math.min(stealCap, this.stealLeft + stealCap * dt);
    const leechCap = this.maxHp * LEECH_PER_SEC;
    this.leechLeft = Math.min(leechCap, this.leechLeft + leechCap * dt);
    if (this.wardTimer > 0) {
      this.wardTimer -= dt;
      if (this.wardTimer <= 0) this.ward = 1;
    }

    if (this.floor) this.climb(this.floor, dt);
    else this.spawn();
    this.rebuildHash();
    this.moveMonsters(dt);
    this.burnMonsters(dt);
    this.arsenal.update(dt);
    this.pets.update(dt);
    this.dao.update(dt, ix, iy);
    this.procs.update(dt, ix, iy);
    this.awakening.update(dt);
    this.encounters.update(dt);
    this.fortunes.update(dt);
    this.hazards.update(dt);
    if (!this.status && this.won) this.finishWin();
    if (!this.status && this.topped) this.topOut();
    if (!this.status && this.clock > this.zone.durationSec + this.data.runRules.bossFightMaxSec)
      this.status = "retreat";
    const before = this.level;
    this.updateGems(dt);
    if (this.level !== before) this.applySkills();
    if (this.floor?.door?.law.noHeal && !this.resting) {
      this.hp = Math.min(this.hp, this.hpCap);
      this.hpCap = this.hp;
    }
  }

  private spawn(): void {
    const budget = spawnBudget(this.zone, this.clock);
    const max = this.data.runRules.maxAliveMonsters;
    while (this.spawned < budget) {
      this.spawned++;
      const { monster, hpScale, dmgScale } = pickSpawn(
        this.rngSpawn,
        this.zone,
        this.clock,
        this.monsterById,
      );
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
        dmgScale,
      );
    }
  }

  /** Yêu thú còn phải diệt ở tầng này, gồm cả con chưa ra. */
  get floorLeft(): number {
    const f = this.floor;
    return f ? f.count - this.floorSpawned + this.alive : 0;
  }

  /** Giữa hai tầng: đang nghỉ, đang chọn cửa hoặc đang bay lên. */
  get resting(): boolean {
    return this.floorBreak > 0 || this.rising > 0 || this.doorOffer !== null;
  }

  /** Leo tháp: sinh đủ số yêu thú của tầng, diệt hết thì nghỉ một nhịp, chọn cửa rồi bay lên. */
  private climb(f: TowerFloor, dt: number): void {
    if (this.floorBreak > 0) {
      this.floorBreak -= dt * this.pace.rate;
      if (this.floorBreak > 0) return;
      // Nghỉ xong, linh khí đã về tay thì mới mở cửa.
      const offer = towerDoors(this.seed, f.no, this.rules.perks);
      if (offer.length > 0) this.doorOffer = offer;
      else this.rising = TOWER.riseSec;
    }
    if (this.doorOffer) return;
    if (this.rising > 0) {
      const mid = TOWER.riseSec / 2;
      const before = this.rising;
      this.rising -= dt * this.pace.rate;
      // Đổi phòng lúc màn hình đang bị che.
      if (before > mid && this.rising <= mid) this.enterFloor(f);
      if (this.rising > 0) return;
    }
    if (!this.floorBossOut) {
      this.floorBossOut = true;
      this.encounters.spawnFloorBoss(f);
    }
    const { afterSec } = TOWER.rage;
    if (this.floorPlaySec < afterSec && this.floorPlaySec + dt >= afterSec)
      this.notice = "Sát khí dâng trào: yêu thú nhanh và đau dần!";
    this.floorPlaySec += dt;
    if (f.door?.law.storm) this.storm(dt);
    const rush = this.alive < TOWER.rush.below ? TOWER.rush.mult : 1;
    this.floorSec += dt * this.pace.rate * rush;
    const due = Math.min(f.count, Math.floor(this.floorSec * f.perSec + 1e-9));
    while (this.floorSpawned < due) {
      this.floorSpawned++;
      const m = this.monsterById.get(this.rngSpawn.weighted(f.monsters, (x) => x.weight).id);
      if (!m) continue;
      const [x, y] = this.wallPoint(this.rngSpawn);
      const i = this.addMonster(m, x, y, f.hpMult, f.damageMult);
      if (i < 0) continue;
      if (f.door?.law.shield) this.encounters.applyTraits(i, TRAIT_BIT.shield);
      this.mspeed[i] = f.door?.law.speed ?? 1;
    }
    if (this.floorSpawned < f.count || this.alive > 0 || f.boss?.elite) return;
    this.clearFloor(f);
  }

  /** Boss tinh anh ngã: hộ vệ tan theo và vẫn tính là đã diệt, rương mở hết, sang trọng kế. */
  private topOut(): void {
    this.killWithin(Infinity);
    for (let i = 0; i < this.capacity; i++) this.dismissMonster(i);
    this.encounters.openAllChests();
    this.collectChest(true);
    if (this.floor) this.clearFloor(this.floor);
  }

  private clearFloor(f: TowerFloor): void {
    this.floorsCleared = f.no;
    this.seals += f.seals;
    if (f.door) this.passDoor(f.door);
    this.encounters.openAllChests();
    this.encounters.clearTelegraphs();
    const heal = (f.boss ? TOWER.bossHealPct : TOWER.healPct) + (this.rules.perks?.restPct ?? 0);
    this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * heal) / 100);
    // Hết tầng thì gom hết, vì tầng sau không còn yêu thú cũ để quay lại.
    this.magnetize(Infinity);
    if (f.no >= towerHeight(this.data.zones)) {
      this.status = "victory";
      return;
    }
    this.setFloor(f.no + 1, null);
    this.floorBreak = TOWER.breakSec;
  }

  /** Nhân sát thương khi đánh một tầng quá lâu. */
  private get rage(): number {
    const { afterSec, everySec } = TOWER.rage;
    return 1 + Math.max(0, this.floorPlaySec - afterSec) / everySec;
  }

  private setFloor(no: number, door: TowerDoor | null): void {
    this.floor = towerFloorAt(this.data.zones, no, door, this.rules.perks);
    this.floorSpawned = 0;
    this.floorSec = 0;
    this.floorPlaySec = 0;
    this.floorBossOut = false;
  }

  /** Sang phòng của tầng `f`: đứng giữa phòng, dọn đồ cũ trên đất, trọng mới thì đổi giới. */
  private enterFloor(f: TowerFloor): void {
    this.encounters.clearGround();
    this.px = 0;
    this.py = 0;
    if (f.zoneId === this.zone.id) return;
    this.zone = modeZone(towerZone(this.data.zones, f.no), this.rules);
    this.obstacles = new Obstacles(f.zoneId, TOWER.roomRadius);
    this.hazards = new Hazards(this, Rng.fromSeed(this.seed).fork(`hazard-${f.zoneId}`));
  }

  /** Nhảy thẳng tới tầng `no` để thử nghiệm: coi như đã vượt mọi tầng dưới. */
  jumpToFloor(no: number): void {
    this.floorsCleared = no - 1;
    this.setFloor(no, null);
    this.floorBreak = 0;
    this.rising = 0;
    this.doorOffer = null;
    if (this.floor) this.enterFloor(this.floor);
  }

  /** Chọn cửa vào tầng kế. */
  chooseDoor(index: number): boolean {
    const door = this.doorOffer?.[index];
    if (!door || this.status || !this.floor) return false;
    this.doorOffer = null;
    this.doors = [...this.doors, door.id];
    if (door.to !== undefined) {
      // Bay qua: nhận lượt chọn ngay, vào thẳng tầng đích không có luật.
      this.floorsCleared = door.to - 1;
      this.pendingLevelUps += door.gift.picks ?? 0;
      this.setFloor(door.to, null);
    } else this.setFloor(this.floor.no, door);
    this.rising = TOWER.riseSec;
    this.hpCap = Infinity;
    this.stormIn = TOWER.storm.everySec;
    return true;
  }

  /** Giây còn lại để kịp thưởng của cửa đang đánh; null là cửa không tính giờ. */
  get doorTimeLeft(): number | null {
    const sec = this.floor?.door?.law.withinSec;
    return sec === undefined ? null : Math.max(0, sec - this.floorPlaySec);
  }

  /** Qua tầng: nhận thưởng của cửa. */
  private passDoor(door: TowerDoor): void {
    if (this.floorPlaySec > (door.law.withinSec ?? Infinity)) {
      this.notice = `${door.name}: quá giờ, mất thưởng`;
      return;
    }
    const g = door.gift;
    for (const k of ["might", "maxHp", "cooldown", "area"] as const)
      this.doorGift[k] = Math.min(TOWER.giftCap[k], this.doorGift[k] + (g[k] ?? 0));
    this.pendingLevelUps += g.picks ?? 0;
    this.applySkills();
    this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * (g.healPct ?? 0)) / 100);
    if (Object.keys(g).length > 0) this.notice = `Qua ${door.name}: ${door.reward}`;
  }

  private storm(dt: number): void {
    this.stormIn -= dt;
    if (this.stormIn > 0) return;
    const s = TOWER.storm;
    this.stormIn += s.everySec;
    this.encounters.telegraph(
      this.px,
      this.py,
      s.radius,
      s.delaySec,
      this.maxHp * s.damage,
      false,
      null,
      0,
      this.fxIndex("lightning-strike"),
    );
  }

  /** Một chỗ sát tường phòng tháp, không ra ngay cạnh người chơi đang đứng gần tường. */
  wallPoint(rng: Rng): [number, number] {
    const a = rng.float(0, TAU);
    const r = TOWER.roomRadius - 20;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    return Math.hypot(x - this.px, y - this.py) < SPAWN_GAP ? [-x, -y] : [x, y];
  }

  /** Thêm một yêu thú bất kỳ (tinh anh, boss ở T09 cũng dùng hàm này). Trả chỉ số ô hoặc -1. */
  addMonster(m: Monster, x: number, y: number, hpScale = 1, dmgScale = 1): number {
    if (this.freeMonsterTop === 0) return -1;
    const i = this.freeMonsters[--this.freeMonsterTop] ?? -1;
    this.mx[i] = x;
    this.my[i] = y;
    this.mhp[i] = m.hp * hpScale * this.rules.hpMult;
    this.mfull[i] = this.mhp[i] ?? 0;
    this.mtype[i] = this.typeIndex.get(m.id) ?? 0;
    this.malive[i] = 1;
    this.mtraits[i] = 0;
    this.mspeed[i] = 1;
    this.mdmg[i] = dmgScale;
    this.mshield[i] = 0;
    this.mminion[i] = 0;
    this.eliteMoves.born(i);
    this.mstun[i] = 0;
    this.mslowSec[i] = 0;
    this.mburnSec[i] = 0;
    this.mmark[i] = null;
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
      const moves = this.eliteMoves;
      if (m.tier !== "normal") moves.step(i, dt);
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
      const stunned = (this.mstun[i] ?? 0) > 0;
      if (stunned) this.mstun[i] = (this.mstun[i] ?? 0) - dt;
      if (d > 0.001 && !stunned && !moves.charging(i)) {
        const slowed = this.mslowSec[i] ?? 0;
        if (slowed > 0) this.mslowSec[i] = slowed - dt;
        const sp =
          m.speed *
          moves.slowTaken(
            i,
            (slowed > 0 ? 1 - (this.mslow[i] ?? 0) : 1) *
              this.dao.monsterSpeed(d, m.tier === "boss") *
              this.pets.monsterSpeed(d, m.tier === "boss") *
              this.awakening.monsterSpeed(d, m.tier === "boss"),
          ) *
          (this.mspeed[i] ?? 1) *
          this.rules.speedMult *
          this.pace.monsterSpeed *
          Math.min(TOWER.rage.maxSpeed, 1 + (this.rage - 1) * TOWER.rage.speed) *
          this.hazards.monsterSpeed(x, y);
        x += (dx / d) * sp * dt;
        y += (dy / d) * sp * dt;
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
      // Yêu thú vòng qua vật cản như tu sĩ; boss to lớn nên giẫm qua. Tầng tháp đánh quá lâu thì con
      // nào cũng giẫm qua, để không con nào kẹt sau đá làm trận đứng yên.
      if (m.tier !== "boss" && this.rage <= 1) {
        this.obstacles.resolve(x, y, m.radius);
        x = this.obstacles.x;
        y = this.obstacles.y;
      }
      this.mx[i] = x;
      this.my[i] = y;

      // Chạm người chơi.
      const enc = this.encounters;
      if (this.invuln <= 0 && !moves.dashing(i) && !(enc.moves.hidden && i === enc.bossIndex)) {
        const cx = this.px - x;
        const cy = this.py - y;
        const r = pr + m.radius;
        if (cx * cx + cy * cy < r * r)
          this.hurtPlayer(m.damage * (this.mdmg[i] ?? 1), false, this.elementOf(i));
      }
    }
  }

  /**
   * Người chơi trúng đòn. Đòn có vùng báo trước trúng cả khi đang bất tử ngắn.
   * `element` là hệ của yêu thú ra đòn; null với cơ chế giới, không tính khắc chế.
   */
  hurtPlayer(dmg: number, telegraphed = false, element: CombatElement | null = null): void {
    if (this.status || this.won || this.topped) return;
    if (!telegraphed && this.invuln > 0) return;
    this.invuln = this.data.runRules.player.invulnSec;
    if (this.dao.blocks()) return;
    if (this.ward > 0) {
      // Cương khí (Linh mạch, Huyền Quy) đỡ trọn một đòn rồi tụ lại.
      this.ward = 0;
      this.wardTimer = this.baseStats.wardSec;
      this.fx.push(this.fxIndex("divine-shield"), this.px, this.py, 28);
      return;
    }
    if (this.baseStats.dodge > 0 && this.rngCombat.chance(this.baseStats.dodge / 100)) return;
    const affinity = element ? AFFINITY[elementMatchup(this.element, element)].taken : 1;
    const taken = damageAfterArmor(
      dmg *
        this.rules.damageMult *
        this.rage *
        (1 - (this.rules.perks?.guardPct ?? 0) / 100) *
        affinity *
        (element ? this.hazards.hurt() : 1),
      this.mods.armor,
    );
    const hurt = Math.max(1, this.dao.soften(taken * this.damageTakenMult, telegraphed));
    this.hp -= this.awakening.absorb(this.procs.absorb(hurt));
    this.hitsTaken++;
    this.dao.onHurt();
    this.procs.onHurt();
    this.checkDeath();
  }

  /** Mất máu đều theo thời gian (vũng độc, thủy triều): không tính là trúng đòn, không bị né. */
  drainHp(amount: number): void {
    if (this.status || this.won || amount <= 0 || this.dao.guarding) return;
    this.hp -= amount * this.damageTakenMult;
    this.checkDeath();
  }

  private checkDeath(): void {
    const revive = this.hp <= 0 ? this.revives.pop() : undefined;
    if (revive !== undefined) {
      this.hp = (this.maxHp * revive) / 100;
      this.hpCap = this.hp;
      this.notice = "Niết bàn: hồi sinh!";
      this.dao.onRevive();
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.status = "dead";
    }
  }

  /** Dịch chuyển người chơi (khe không gian), tránh rơi vào vật cản. */
  teleport(x: number, y: number): void {
    this.fx.push(this.fxIndex("poof"), this.px, this.py, 24);
    this.slideTo(x, y);
    this.fx.push(this.fxIndex("poof"), this.px, this.py, 24);
  }

  /** Đặt người chơi vào chỗ gần nhất không vướng vật cản. */
  slideTo(x: number, y: number): void {
    if (!this.obstacles.resolve(x, y, this.playerRadius)) return;
    this.px = this.obstacles.x;
    this.py = this.obstacles.y;
  }

  /** Một yêu thú bất kỳ trên màn hình, -1 nếu không có. */
  randomVisible(rng: Rng): number {
    if (this.alive === 0) return -1;
    let i = rng.int(0, this.capacity - 1);
    for (let k = 0; k < this.capacity; k++, i = (i + 1) % this.capacity)
      if (
        this.malive[i] &&
        Math.abs((this.mx[i] ?? 0) - this.px) <= this.viewW / 2 &&
        Math.abs((this.my[i] ?? 0) - this.py) <= this.viewH / 2
      )
        return i;
    return -1;
  }

  /** Đòn của giới (sét) trúng yêu thú: thường mất `fraction` máu tối đa, tinh anh và boss một phần mười. */
  blastMonsters(x: number, y: number, r: number, fraction: number): void {
    const out = this.scratch;
    const n = this.hash.query(x, y, r + this.maxMonsterRadius, out);
    for (let k = 0; k < n; k++) {
      const i = out[k] ?? -1;
      if (i < 0 || !this.malive[i]) continue;
      const m = this.monsterTypes[this.mtype[i] ?? 0];
      if (!m) continue;
      const dx = (this.mx[i] ?? 0) - x;
      const dy = (this.my[i] ?? 0) - y;
      const rr = r + m.radius;
      if (dx * dx + dy * dy > rr * rr) continue;
      const dmg = m.hp * fraction * (m.tier === "normal" ? 1 : 0.1);
      this.mhp[i] = (this.mhp[i] ?? 0) - dmg;
      if ((this.mhp[i] ?? 0) <= 0) this.killMonster(i);
    }
  }

  /** Duyệt mọi yêu thú đang sống cho cơ chế giới: ô, vị trí, bán kính. `f` được phép làm nó chết. */
  eachMonster(f: (i: number, x: number, y: number, r: number) => void): void {
    for (let i = 0; i < this.capacity; i++)
      if (this.malive[i]) f(i, this.mx[i] ?? 0, this.my[i] ?? 0, this.monsterRadius(i));
  }

  isBoss(i: number): boolean {
    return this.monsterTypes[this.mtype[i] ?? 0]?.tier === "boss";
  }

  isElite(i: number): boolean {
    return this.monsterTypes[this.mtype[i] ?? 0]?.tier === "elite";
  }

  /** Đang bị thiêu đốt: sát thương mỗi giây, 0 là không cháy. */
  burnOf(i: number): number {
    return (this.mburnSec[i] ?? 0) > 0 ? (this.mburn[i] ?? 0) : 0;
  }

  /** Đang bị chậm, để vẽ. */
  isSlowed(i: number): boolean {
    return (this.mslowSec[i] ?? 0) > 0;
  }

  /** Làm choáng yêu thú; boss không bị, tinh anh kháng bớt. */
  stunMonster(i: number, sec: number): void {
    if (this.isBoss(i)) return;
    this.mstun[i] = Math.max(this.mstun[i] ?? 0, this.eliteMoves.stunTaken(i, sec));
  }

  /**
   * Cơ chế giới bào máu yêu thú: yêu thú thường mất `fraction` máu đang có (ít nhất tính theo máu gốc,
   * nên yếu thì chết hẳn), để vẫn có ích khi máu tăng theo đợt. Tinh anh và boss chỉ mất 2% máu gốc
   * nhân fraction, không bỏ qua được trận boss.
   */
  chipMonster(i: number, fraction: number): void {
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    if (!m || !this.malive[i]) return;
    const hp = this.mhp[i] ?? 0;
    this.mhp[i] = hp - (m.tier === "normal" ? Math.max(m.hp, hp) : m.hp * 0.02) * fraction;
    if ((this.mhp[i] ?? 0) <= 0) this.killMonster(i);
  }

  /** Cơ chế giới hồi máu yêu thú, không vượt quá máu lúc sinh ra. */
  healMonster(i: number, fraction: number): void {
    // Tầng tháp đánh quá lâu thì thôi hồi, không thì con cuối cứ đầy máu lại mãi.
    if (this.rage > 1) return;
    const [hp, full] = [this.mhp[i] ?? 0, this.mfull[i] ?? 0];
    if (this.malive[i] && hp < full) this.mhp[i] = Math.min(full, hp + full * fraction);
  }

  /** Diệt yêu thú ở ô i: rơi linh khí, giải phóng ô. */
  killMonster(i: number): void {
    if (!this.malive[i]) return;
    if (this.encounters.moves.rises(i)) return;
    const m = this.monsterTypes[this.mtype[i] ?? 0];
    if (m) this.encounters.onKill(i);
    this.awakening.onKill(i);
    this.malive[i] = 0;
    this.alive--;
    this.freeMonsters[this.freeMonsterTop++] = i;
    if (!m) return;
    const minion = this.mminion[i] === 1;
    this.fortunes.onKill(i);
    this.dao.onKill(m, this.mx[i] ?? 0, this.my[i] ?? 0, minion);
    if (m.tier === "normal") {
      this.aliveNormal--;
      if (!minion) {
        this.kills++;
        for (const h of this.healPerKills)
          if (this.kills % h.every === 0) this.hp = Math.min(this.maxHp, this.hp + h.value);
      }
    }
    if (m.tier === "elite" && !minion) this.elitesKilled++;
    if (m.tier !== "boss" && m.radius >= 10)
      this.fx.push(this.fxIndex("poof"), this.mx[i] ?? 0, this.my[i] ?? 0, m.radius);
    if (m.xp > 0 && !minion)
      this.dropGem(
        this.mx[i] ?? 0,
        this.my[i] ?? 0,
        m.xp * this.hazards.xpMult() * (this.floor?.xpMult ?? 1),
      );
    if (m.tier === "normal" && !minion)
      this.hazards.maybeRevive(this.mtype[i] ?? 0, this.mx[i] ?? 0, this.my[i] ?? 0);
  }

  /** Yêu thú rời trận mà không tính là bị hạ: không rơi gì, không kích thiên phú. */
  dismissMonster(i: number): void {
    if (!this.malive[i]) return;
    this.malive[i] = 0;
    this.alive--;
    this.freeMonsters[this.freeMonsterTop++] = i;
    if (this.monsterTypes[this.mtype[i] ?? 0]?.tier === "normal") this.aliveNormal--;
    this.fx.push(this.fxIndex("poof"), this.mx[i] ?? 0, this.my[i] ?? 0, 24);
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
    const pickR = this.playerRadius + 4;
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
      const sp = (this.gspeed[g] ?? 0) + 800 * dt;
      this.gspeed[g] = sp;
      const d = Math.sqrt(d2);
      const stepLen = Math.min(d, sp * dt);
      this.gx[g] = (this.gx[g] ?? 0) + (dx / d) * stepLen;
      this.gy[g] = (this.gy[g] ?? 0) + (dy / d) * stepLen;
    }
  }

  private collectGem(g: number): void {
    this.xp += (this.gval[g] ?? 0) * (1 + this.mods.growth / 100);
    this.gstate[g] = Gem.Free;
    this.freeGems[this.freeGemTop++] = g;
    this.gems--;
    if (this.lastGem === g) this.lastGem = -1;
    for (let need = this.xpToNext; this.xp >= need; need = this.xpToNext) {
      this.xp -= need;
      this.level++;
      this.pendingLevelUps += this.dao.picksAt(this.level);
      this.procs.onLevelUp();
    }
  }

  /** Hút linh khí quanh người: nam châm, linh sủng, bí thuật, Đạo chủng. */
  magnetizeNear(): void {
    this.magnetize(this.data.runRules.drops.magnetRadius);
  }

  magnetize(r: number): void {
    for (let g = 0; g < GEM_CAPACITY; g++) {
      if (this.gstate[g] !== Gem.Idle) continue;
      const dx = this.px - (this.gx[g] ?? 0);
      const dy = this.py - (this.gy[g] ?? 0);
      if (dx * dx + dy * dy <= r * r) this.gstate[g] = Gem.Flying;
    }
  }

  /** Diệt mọi yêu thú trong bán kính r quanh người chơi. Dùng cho thử nghiệm và bạo phá phù. */
  killWithin(r: number, normalsOnly = false): number {
    let n = 0;
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.malive[i]) continue;
      if (normalsOnly && this.monsterTypes[this.mtype[i] ?? 0]?.tier !== "normal") continue;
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
      const { monster, hpScale } = pickSpawn(this.rngMisc, this.zone, this.clock, this.monsterById);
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
