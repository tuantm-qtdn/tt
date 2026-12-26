import {
  DIFFICULTIES,
  type ElementId,
  type EquippedGear,
  type EquippedTechnique,
  GAME_DATA,
  ZONE_LADDER,
  type GearSlot,
  type ModeRules,
  type OwnedMeta,
  type PlayerRunStats,
  REALMS,
  Rng,
  TECHNIQUE_RULES,
  bestLoadout,
  breakthrough,
  breakthroughRisk,
  breakthroughTarget,
  computeRunRewards,
  computeStats,
  enhance,
  enhanceCost,
  gainCultivation,
  meridianBlocker,
  meridianPoints,
  meridianTree,
  metaBlocker,
  metaCost,
  modeRules,
  pendingDaoSeeds,
  modeZone,
  cultivationMultOf,
  NORMAL_RULES,
  type RunMode,
  type RunResult,
  salvageYield,
  spawnBudget,
  gainTechniqueMastery,
  type GeneratedItem,
  newDaoCompletions,
  scrollTechnique,
  QUALITIES,
  type QualityId,
  setOf,
  type TechniqueGrade,
  techniqueBreakCheck,
  techniqueLayerCost,
  techniqueMasteryGain,
} from "@tt/shared";
import { Stash } from "./stash.ts";
import { type BotRun, type BotSkill, playRun } from "./bot.ts";

/** Phần linh thạch bot dành mở rương. */
const CHEST_SHARE = 0.2;

type Gear = EquippedGear & {
  readonly slot: GearSlot;
  readonly quality: QualityId;
  readonly itemLevel: number;
};

/** Món của bộ kém đồ mới quá ngần này cấp thì không giữ nữa (hai giới). */
const SPARE_LEVELS = 11;
const SPARE_COPIES = 2;
const tierOf = (g: Gear): number => QUALITIES.find((q) => q.id === g.quality)?.tier ?? 0;

/** Hồ sơ người chơi rút gọn: đủ để đi hết vòng trận → thưởng → nâng cấp mà không cần server. */
export class Profile {
  realm = 0;
  exp = 0;
  stones = 0;
  /** Phần linh thạch đang dành cho nút Linh mạch kế tiếp, không đem chia cho rương và cường hóa nữa. */
  private saved = 0;
  insight = 0;
  iron = 0;
  playedSec = 0;
  runs = 0;
  readonly gear = new Map<GearSlot, Gear>();
  /** Món của bộ chưa mặc, để dành ghép cho đủ. */
  private spare: Gear[] = [];
  techniques: (EquippedTechnique & { mastery: number })[] = [];
  meta: OwnedMeta[] = [];
  opened: string[] = [];
  /** Số trận còn bị Tâm ma: 30 phút giờ thật là chừng hai trận. */
  heartDemon = 0;
  /** Thảo dược, đan, rương, linh sủng, thành tựu. */
  readonly stash = new Stash();
  /** Giới đã phá đảo ở Lịch luyện. */
  readonly cleared: string[] = [];
  /** Thử thách Đạo tâm đã xong. */
  daoTam: string[] = [];
  private chestFund = 0;
  /** Đạo chủng mang theo, tự chọn mỗi khi lên đại cảnh giới. */
  daoSeeds: readonly string[] = [];
  readonly rng: Rng;

  constructor(
    readonly characterId: string,
    seed: string,
    /** Tam linh căn là loại hay gặp nhất, tu vi ×1. */
    readonly spiritRoot: readonly ElementId[] = ["kim", "moc", "thuy"],
  ) {
    this.rng = Rng.fromSeed(`ho-so-${seed}`);
  }

  stats(
    over: Partial<{
      gear: Gear[];
      techniques: EquippedTechnique[];
      pills: { code: string; value: number }[];
    }> = {},
  ): PlayerRunStats {
    return computeStats(
      {
        characterId: this.characterId,
        realmLevel: this.realm,
        buffs: [
          ...(this.heartDemon > 0 ? [{ code: "tam-ma", value: -20 }] : []),
          ...(over.pills ?? []),
        ],
        pets: this.stash.carried(this.characterId),
        daoTam: { characterId: this.characterId, done: this.daoTam },
        gear: over.gear ?? [...this.gear.values()],
        techniques: over.techniques ?? this.techniques,
        spiritRoot: this.spiritRoot,
        meta: this.meta,
        meridians: { characterId: this.characterId, opened: this.opened },
        daoSeeds: this.daoSeeds,
      },
      GAME_DATA,
    );
  }

  /** Đánh thử một trận mà không nhận thưởng: hồ sơ giữ nguyên. */
  attempt(
    zoneId: string,
    mode: RunMode,
    skill: BotSkill = "thuong",
    seed = "can-bang",
    tempo = 0,
  ): BotRun {
    return playRun(
      {
        seed,
        zoneId,
        characterId: this.characterId,
        viewW: 400,
        viewH: 800,
        stats: this.stats(),
        rules: modeRules(mode),
      },
      skill,
      2400,
      tempo,
    );
  }

  /** Chơi một trận, nhận thưởng rồi tiêu hết vào nâng cấp. */
  play(zoneId: string, rules: ModeRules = NORMAL_RULES, skill: BotSkill = "thuong"): BotRun {
    const base = GAME_DATA.zones.find((z) => z.id === zoneId);
    if (!base) throw new Error(zoneId);
    const stats = this.stats({
      pills: this.cleared.includes(zoneId) ? [] : this.stash.fightPills(this.rng),
    });
    const run = playRun(
      {
        seed: `${this.characterId}-${this.runs}-${this.rng.int(0, 1e9)}`,
        zoneId,
        characterId: this.characterId,
        viewW: 400,
        viewH: 800,
        stats,
        rules,
      },
      skill,
    );
    this.runs++;
    this.playedSec += run.result.survivedSec;
    this.collect(run.result, modeZone(base, rules), rules, stats);
    this.spend();
    return run;
  }

  /**
   * Nhận thưởng của một trận thắng điển hình mà không mô phỏng, để dựng nhanh hồ sơ ở giới bất kỳ.
   * Số liệu lấy theo trận thắng thật của bot.
   */
  grind(zoneId: string, rules: ModeRules = NORMAL_RULES): void {
    const base = GAME_DATA.zones.find((z) => z.id === zoneId);
    if (!base) throw new Error(zoneId);
    const zone = modeZone(base, rules);
    const elites = zone.elites.reduce((n, e) => n + e.count, 0);
    const result: RunResult = {
      status: "victory",
      survivedSec: zone.durationSec + 40,
      kills: Math.floor(spawnBudget(zone, zone.durationSec) * 0.98),
      elitesKilled: elites,
      bossKilled: true,
      chestsOpened: elites + 2,
      level: 50,
      finalSkills: [],
      damageBySkill: {},
    };
    this.runs++;
    this.playedSec += result.survivedSec;
    this.collect(result, zone, rules, this.stats());
    this.spend();
  }

  private collect(
    result: RunResult,
    zone: (typeof GAME_DATA.zones)[number],
    rules: ModeRules,
    stats: PlayerRunStats,
  ): void {
    this.heartDemon = Math.max(0, this.heartDemon - 1);
    this.stash.afterRun();
    this.record(result, zone, rules);
    const r = computeRunRewards(this.rng, result, {
      zone,
      spiritRootElements: this.spiritRoot.length,
      cultivationBonus: stats.expPct / 100,
      luck: (stats.mods.luck ?? 0) + rules.lootLuck,
      itemLevelBonus: rules.itemLevelBonus,
      minQuality: rules.minQuality,
      stonesPct: stats.stonesPct,
      insightPct: stats.insightPct,
    });
    this.stones += Math.round(r.spiritStones * rules.rewardMult);
    this.insight += Math.round(r.insight * rules.rewardMult);
    const g = gainCultivation(
      this.realm,
      this.exp,
      Math.round(r.cultivationExp * cultivationMultOf(rules)),
      REALMS,
    );
    this.realm = g.realmLevel;
    this.exp = g.cultivationExp;
    for (const h of r.herbs) this.stash.addHerb(h.herb, h.quality);
    for (const q of r.eggs) this.stash.hatch(this.rng, q);
    this.advance();
    // Người chơi thật luôn chọn Đạo chủng; bot xoay vòng Công, Thủ, Cơ duyên cho công bằng.
    for (const gate of pendingDaoSeeds(this.daoSeeds, this.realm, GAME_DATA)) {
      const pick = gate.seeds[this.daoSeeds.length % gate.seeds.length];
      if (pick) this.daoSeeds = [...this.daoSeeds, pick.id];
    }
    for (const it of r.items) this.takeItem(it);
    this.techniques = this.techniques.map((t) =>
      gainTechniqueMastery(
        t,
        techniqueMasteryGain(result.survivedSec, result.status === "victory"),
      ),
    );
    for (const x of r.scrolls) this.takeScroll(x.techniqueId, x.quality);
  }

  /** Đếm cho thành tựu, Đạo tâm và mở khóa linh sủng. */
  private record(
    result: RunResult,
    zone: (typeof GAME_DATA.zones)[number],
    rules: ModeRules,
  ): void {
    const s = this.stash;
    const won = result.status === "victory";
    s.count("kills", result.kills);
    s.count("elites", result.elitesKilled);
    s.count("bosses", result.bossKilled ? 1 : 0);
    s.count("wins", won ? 1 : 0);
    s.reach("bestLevel", result.level);
    if (result.bossKilled) s.bossDrop(this.rng, zone.tier, won && !this.cleared.includes(zone.id));
    if (rules === NORMAL_RULES) {
      if (won && !this.cleared.includes(zone.id)) this.cleared.push(zone.id);
      const run = {
        characterId: this.characterId,
        zoneId: zone.id,
        mode: "thuong",
        result,
      } as const;
      for (const c of newDaoCompletions(run, this.daoTam, GAME_DATA)) {
        this.daoTam.push(c.id);
        this.insight += c.reward.insight;
      }
    }
    s.reach("zonesCleared", this.cleared.length);
    s.reach("daoTam", this.daoTam.length);
    s.unlockPets(this.cleared);
  }

  /** Uống tu vi đan rồi đột phá nếu đã tới bình cảnh và luyện được đan. */
  private advance(): void {
    const next = REALMS.find((x) => x.level > this.realm && x.breakthrough);
    const near = next && next.level - this.realm <= 5 ? (next.breakthrough?.pill ?? null) : null;
    this.stash.fuseHerbs(next?.breakthrough?.pill);
    const toNext = REALMS[this.realm]?.expToNext ?? 0;
    if (toNext > 0 && !breakthroughTarget(this.realm, this.exp, REALMS)) {
      const g = gainCultivation(
        this.realm,
        this.exp,
        this.stash.cultivationPills(this.rng, toNext, near),
        REALMS,
      );
      this.realm = g.realmLevel;
      this.exp = g.cultivationExp;
    }
    if (!breakthroughTarget(this.realm, this.exp, REALMS)) return;
    const target = REALMS[this.realm + 1];
    const pill = target?.breakthrough?.pill;
    const quality = pill ? this.stash.breakthroughPill(this.rng, pill) : null;
    if (!target || !quality) return;
    const supports = this.stash.supportPills(this.rng);
    const b = breakthrough(
      this.rng,
      {
        realmLevel: this.realm,
        cultivationExp: this.exp,
        pillQuality: quality,
        supports,
      },
      REALMS,
    );
    this.realm = b.realmLevel;
    this.exp = b.cultivationExp;
    if (!b.success && breakthroughRisk(target, this.exp, supports).heartDemon) this.heartDemon = 2;
  }

  /**
   * Mặc món tốt hơn, món thừa đem phân giải. Có thêm một món của bộ thì dò lại cả cách mặc với các
   * món của bộ để dành; đồ lẻ chỉ cần so với món đang ở cùng ô.
   */
  private takeItem(it: GeneratedItem): void {
    const worn = [...this.gear.values()];
    const next: Gear = { ...it, enhanceLevel: 0 };
    // So khi cùng +0 để không giữ mãi đồ cũ chỉ vì đã cường hóa.
    const score = (gear: readonly Gear[]) =>
      power(this.stats({ gear: gear.map((g) => ({ ...g, enhanceLevel: 0 })) }));
    let best: readonly Gear[] = [...worn.filter((g) => g.slot !== it.slot), next];
    // Kém hẳn món cùng mẫu đang có, lại không hơn ở hệ ngũ hành, thì khỏi dò.
    const beaten = [...worn, ...this.spare].some(
      (g) =>
        g.templateId === it.templateId &&
        tierOf(g) > tierOf(next) &&
        g.itemLevel >= it.itemLevel &&
        (it.element === null || g.element === it.element),
    );
    if (beaten) best = worn;
    else if (setOf(it.templateId, GAME_DATA))
      best = bestLoadout(worn, [...worn, ...this.spare, next], score, GAME_DATA);
    else if (score(best) <= score(worn)) best = worn;

    const rest = [...worn, ...this.spare, next].filter((g) => !best.includes(g));
    this.gear.clear();
    for (const g of best) this.gear.set(g.slot, g);
    this.spare = [];
    // Mỗi món của bộ chỉ giữ hai cái tốt nhất, như người chơi dọn túi.
    rest.sort((a, b) => tierOf(b) - tierOf(a) || b.itemLevel - a.itemLevel);
    for (const g of rest) {
      const keep =
        setOf(g.templateId, GAME_DATA) !== null &&
        g.itemLevel > it.itemLevel - SPARE_LEVELS &&
        this.spare.filter((o) => o.templateId === g.templateId).length < SPARE_COPIES;
      if (keep) this.spare.push(g);
      else this.iron += salvageYield(g.quality, g.enhanceLevel);
    }
  }

  /** Lắp bí tịch nếu mạnh hơn cuốn đang dùng. */
  private takeScroll(techniqueId: string, quality: QualityId): void {
    const kind = GAME_DATA.techniques.find((t) => t.id === techniqueId)?.kind;
    if (!kind) return;
    const cand = { techniqueId, quality, layer: 1, mastery: 0 };
    const kindOf = (t: EquippedTechnique) =>
      GAME_DATA.techniques.find((x) => x.id === t.techniqueId)?.kind;
    if (this.techniques.some((t) => t.techniqueId === techniqueId)) return;
    const same = this.techniques.filter((t) => kindOf(t) === kind);
    if (same.length < TECHNIQUE_RULES.slots[kind]) this.techniques.push(cand);
    else
      for (const old of same) {
        const swapped = this.techniques.map((t) => (t === old ? cand : t));
        const lv1 = this.techniques.map((t) => (t === old ? { ...t, layer: 1 } : t));
        const worth = (list: EquippedTechnique[]) =>
          power(this.stats({ techniques: list })) * list.reduce((k, t) => k * gradeWorth(t), 1);
        if (worth(swapped) > worth(lv1)) {
          this.techniques = swapped;
          break;
        }
      }
  }

  private spend(): void {
    this.stash.reach("realm", this.realm);
    const won = this.stash.claim();
    this.stones += won["linh-thach"] ?? 0;
    this.insight += won["ngo-dao"] ?? 0;
    this.iron += won["tinh-thiet"] ?? 0;
    this.stones -= this.saved;
    // Một phần năm linh thạch để dành mở rương ở Bảo Các.
    this.chestFund += this.stones * CHEST_SHARE;
    this.stones *= 1 - CHEST_SHARE;
    const top = ZONE_LADDER.filter((z) => this.cleared.includes(z.id)).at(-1) ?? ZONE_LADDER[0];
    if (top) {
      const { spent, loot } = this.stash.openChests(this.rng, top, this.chestFund);
      this.chestFund -= spent;
      for (const l of loot) {
        for (const it of l.items) this.takeItem(it);
        for (const x of l.stacks) {
          const id = scrollTechnique(x.code);
          if (id) this.takeScroll(id, x.quality);
        }
      }
    }
    const lo = this.stash.tendFurnace(this.cleared, this.stones, this.iron);
    this.stones -= lo.stones;
    this.iron -= lo.iron;
    // Phần còn lại chia đôi: cường hóa, và Linh mạch (mua nút rẻ nhất trước).
    let forge = this.stones / 2;
    this.stones -= forge;
    for (;;) {
      const g = [...this.gear].sort((a, b) => a[1].enhanceLevel - b[1].enhanceLevel)[0];
      if (!g || g[1].enhanceLevel >= 12) break;
      const c = enhanceCost(g[1].enhanceLevel, g[1].quality);
      if (c.linhThach > forge || c.tinhThiet > this.iron) break;
      forge -= c.linhThach;
      this.iron -= c.tinhThiet;
      const level = enhance(this.rng, g[1].enhanceLevel).level;
      this.gear.set(g[0], { ...g[1], enhanceLevel: level });
    }
    this.stones += forge + this.saved;
    for (;;) {
      const lv = (id: string) => this.meta.find((m) => m.nodeId === id)?.level ?? 0;
      const next = GAME_DATA.metaNodes
        // Đạo quả là lựa chọn của người chơi; bot không lấy để kết quả không lệch về một kiểu.
        .filter((n) => !n.exclusive && metaBlocker(n, this.meta, GAME_DATA) === null)
        .sort((a, b) => metaCost(a, lv(a.id)) - metaCost(b, lv(b.id)))[0];
      if (!next || metaCost(next, lv(next.id)) > this.stones) break;
      this.stones -= metaCost(next, lv(next.id));
      this.meta = [
        ...this.meta.filter((m) => m.nodeId !== next.id),
        { nodeId: next.id, level: lv(next.id) + 1 },
      ];
    }
    this.saved = this.stones;
    for (;;) {
      const t = [...this.techniques].sort((a, b) => a.layer - b.layer)[0];
      if (!t || t.layer >= TECHNIQUE_RULES.maxLayer) break;
      const cost = techniqueLayerCost(t.layer, t.quality, t.mastery);
      if (cost > this.insight) break;
      this.insight -= cost;
      this.techniques = this.techniques.map((x) =>
        x === t ? { ...x, layer: x.layer + 1, mastery: 0 } : x,
      );
    }
    // Đột phá công pháp khi đủ điều kiện; trả bằng phần linh thạch còn lại sau Linh mạch.
    for (const t of this.techniques) {
      const have = { realmLevel: this.realm, insight: this.insight, stones: this.stones };
      const { ok, next } = techniqueBreakCheck(t, have);
      if (!ok || !next) continue;
      this.insight -= next.insight;
      this.stones -= next.stones;
      this.techniques = this.techniques.map((x) =>
        x === t ? { ...x, rank: (x.rank ?? 0) + 1, path: "a", mastery: 0 } : x,
      );
    }
    this.saved = this.stones;
    for (;;) {
      const pts = meridianPoints(
        this.characterId,
        Math.floor(this.playedSec),
        this.opened,
        GAME_DATA,
      );
      const n = meridianTree(this.characterId, GAME_DATA).find(
        (x) => meridianBlocker(x, this.opened, pts) === null,
      );
      if (!n) break;
      this.opened.push(n.id);
    }
  }
}

/** Số trận ở mỗi giới tới khi phá đảo được, kể cả cày thêm: trung bình khi bot đi hết thang từ tay trắng. */
const RUNS_PER_ZONE = 7;

/** Hồ sơ vừa mở giới này: đã qua mọi giới trước ở Lịch luyện. */
export function profileEntering(
  characterId: string,
  zoneId: string,
  seed: string,
  spiritRoot?: readonly ElementId[],
): Profile {
  const p = new Profile(characterId, seed, spiritRoot);
  for (const here of ZONE_LADDER) {
    if (here.id === zoneId) break;
    for (let k = 0; k < RUNS_PER_ZONE; k++) p.grind(here.id);
  }
  return p;
}

/** Số trận đánh thật (thua vẫn nhận thưởng và nâng cấp) tới lần phá đảo đầu; quá `max` thì Infinity. */
export function runsToClear(p: Profile, zoneId: string, max: number): number {
  for (let n = 1; n <= max; n++) if (p.play(zoneId).result.status === "victory") return n;
  return Infinity;
}

/**
 * Leo bốn bậc độ khó của một giới như người chơi thật: thắng thì lên bậc kế, thua thì cày thêm ba
 * trận ở bậc cao nhất đã qua rồi thử lại. Trả số lần thử của từng bậc; hết lượt thì là Infinity.
 */
export function climb(p: Profile, zoneId: string, maxTries: number): number[] {
  const out: number[] = [];
  let best: RunMode = "thuong";
  p.grind(zoneId);
  for (const d of DIFFICULTIES) {
    let tries = 1;
    while (p.attempt(zoneId, d.mode, "thuong", `leo-${tries}`).result.status !== "victory") {
      if (++tries > maxTries) return [...out, Infinity];
      for (let k = 0; k < 3; k++) p.grind(zoneId, modeRules(best));
    }
    out.push(tries);
    best = d.mode;
    p.grind(zoneId, modeRules(best));
  }
  return out;
}

/** Người chơi thấy mức mạnh của chiêu ghi trên bí tịch, còn `power` chỉ nhìn chỉ số. */
const GRADE_WORTH: Readonly<Record<TechniqueGrade, number>> = {
  yeu: 0.8,
  thuong: 1,
  manh: 1.2,
  cuc: 1.4,
};
const gradeWorth = (t: EquippedTechnique): number =>
  GRADE_WORTH[GAME_DATA.techniques.find((x) => x.id === t.techniqueId)?.grade ?? "thuong"];

/** Sức mạnh gộp: sát thương × sức chịu đòn, chỉ để so hai bộ đồ. */
export function power(s: PlayerRunStats): number {
  const m = s.mods;
  const crit = Math.min(100, s.crit) / 100;
  const dps =
    s.atk *
    (1 + s.damagePct / 100 + 0.8) *
    (1 + crit * (s.critDmg / 100 - 1)) *
    (1 + (m.amount ?? 0) * 0.25) *
    (1 + (m.area ?? 0) / 150) *
    (1 / (1 - Math.min(0.6, (m.cooldown ?? 0) / 100)));
  const ehp =
    s.maxHp *
    (1 + ((m.armor ?? 0) / s.maxHp) * 8) *
    (1 / (1 - s.dodge / 100)) *
    (1 + Math.min(10, s.lifesteal) / 20) *
    (1 + ((m.regen ?? 0) / s.maxHp) * 20) *
    (1 + (m.moveSpeed ?? 0) / 100);
  // Hiệu ứng bộ 4 món đáng khoảng 5 tới 10% cả công lẫn sinh lực.
  const sets = s.procs.filter((p) => GAME_DATA.gearSets.some((x) => x.id === p.techniqueId)).length;
  return (
    dps * ehp * 1.15 ** sets * (1 + ((m.luck ?? 0) + (m.growth ?? 0) + (m.magnet ?? 0) / 4) / 200)
  );
}
