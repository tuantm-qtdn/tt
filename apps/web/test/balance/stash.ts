import {
  ACHIEVEMENTS,
  ALCHEMY_RULES,
  bossRecipe,
  chestRecipes,
  knownRecipes,
  type AchievementMetric,
  type AchievementReward,
  CHESTS,
  type ChestLoot,
  DEFAULT_FURNACE,
  furnaceBonus,
  furnaceById,
  furnaceCost,
  GAME_DATA,
  PETS,
  PET_EGG,
  PET_START_QUALITY,
  type PetView,
  QUALITIES,
  type QualityId,
  RECIPES,
  type Rng,
  type RunPet,
  type SupportPill,
  TRIBULATION_PILLS,
  type Zone,
  addReward,
  carriedPets,
  chestPrice,
  craft,
  hatchPet,
  mergeCopy,
  openChests,
  ownedFurnaces,
  petUnlock,
  pillBuffValue,
  pillCultivation,
  pillEfficiency,
  pillToxicity,
  spareCode,
  feedPet,
  petBite,
  petLevel,
  tierRewards,
  tiersReached,
} from "@tt/shared";

type Recipe = (typeof RECIPES)[number];
const byQuality = [...QUALITIES].reverse().map((q) => q.id);

/** Bot vẫn uống khi đan độc còn để lại ít nhất ngần này hiệu quả. */
const MIN_EFFICIENCY = 0.5;
/** Đan uống trước trận ở giới chưa phá đảo. */
const FIGHT_PILLS = ["cuong-luc-dan", "kim-cang-dan"];

/**
 * Những nguồn mạnh lên ngoài đồ rơi và Linh mạch: thảo dược và luyện đan, rương Bảo Các, linh sủng,
 * thành tựu. Bot dùng theo cách đơn giản mà người chơi bình thường cũng làm.
 */
export class Stash {
  readonly herbs = new Map<string, number>();
  alchemyExp = 0;
  toxicity = 0;
  pets: PetView[] = [];
  private claimed: Record<string, number> = {};
  readonly counts: Partial<Record<AchievementMetric, number>> = {};
  /** Đan phương đã tìm được. */
  found: string[] = [];
  /** Đan lô đang dùng: bot luôn dùng lô mới nhất và chỉ nâng lô đó. */
  furnace: { id: string; level: number } = { id: DEFAULT_FURNACE, level: 1 };
  /** Đếm để báo cáo. */
  pillsEaten = 0;
  chestsOpened = 0;

  /** Đổi sang lô mới nhất rồi nâng khi đủ tiền; trả số linh thạch và tinh thiết đã tiêu. */
  tendFurnace(
    clearedZones: readonly string[],
    stones: number,
    iron: number,
  ): { stones: number; iron: number } {
    const best = ownedFurnaces(clearedZones, {}, DEFAULT_FURNACE).at(-1);
    if (best && best.id !== this.furnace.id) this.furnace = { id: best.id, level: 1 };
    const def = furnaceById(this.furnace.id);
    const spent = { stones: 0, iron: 0 };
    for (;;) {
      const c = def ? furnaceCost(def, this.furnace.level) : null;
      if (!c || spent.stones + c.linhThach > stones || spent.iron + c.tinhThiet > iron)
        return spent;
      spent.stones += c.linhThach;
      spent.iron += c.tinhThiet;
      this.furnace = { ...this.furnace, level: this.furnace.level + 1 };
    }
  }

  addHerb(code: string, quality: QualityId, qty = 1): void {
    const key = `${code}|${quality}`;
    this.herbs.set(key, (this.herbs.get(key) ?? 0) + qty);
  }

  /** Luyện một viên từ thảo dược phẩm cao nhất đủ số; null là thiếu thảo dược hoặc luyện hỏng. */
  private brew(rng: Rng, recipe: Recipe): QualityId | null {
    if (!this.knows(recipe.id)) return null;
    const picked: Record<string, QualityId> = {};
    for (const h of recipe.herbs) {
      const q = byQuality.find((x) => (this.herbs.get(`${h.herb}|${x}`) ?? 0) >= h.qty);
      if (!q) return null;
      picked[h.herb] = q;
    }
    for (const h of recipe.herbs) this.addHerb(h.herb, picked[h.herb] ?? "pham", -h.qty);
    const out = craft(rng, {
      recipe,
      herbQualities: picked,
      furnace: furnaceBonus(this.furnace.id, this.furnace.level, recipe),
      alchemyExp: this.alchemyExp,
      times: 1,
    });
    this.alchemyExp += out.expGained;
    this.count("crafts", 1);
    return out.pills[0]?.quality ?? null;
  }

  private knows(id: string): boolean {
    return knownRecipes(this.found).includes(id);
  }

  bossDrop(rng: Rng, zoneTier: number, firstClear: boolean): void {
    const id = bossRecipe(rng, knownRecipes(this.found), zoneTier, firstClear);
    if (id) this.found.push(id);
  }

  private canBrew(recipe: Recipe): boolean {
    return (
      this.knows(recipe.id) &&
      recipe.herbs.every((h) =>
        byQuality.some((q) => (this.herbs.get(`${h.herb}|${q}`) ?? 0) >= h.qty),
      )
    );
  }

  /** Đan tăng sức cho trận sắp đánh. */
  fightPills(rng: Rng): { code: string; value: number }[] {
    return FIGHT_PILLS.flatMap((id) => {
      const recipe = RECIPES.find((r) => r.id === id);
      const q = recipe && this.brew(rng, recipe);
      return recipe?.effect.kind === "buff" && q
        ? [{ code: id, value: pillBuffValue(recipe.effect.value, q) }]
        : [];
    });
  }

  /** Đan đột phá, thử tối đa vài mẻ; không đủ thảo dược thì trả null. */
  breakthroughPill(rng: Rng, id: string): QualityId | null {
    const recipe = RECIPES.find((r) => r.id === id);
    while (recipe && this.canBrew(recipe)) {
      const q = this.brew(rng, recipe);
      if (q) return q;
    }
    return null;
  }

  /** Đan hỗ trợ độ kiếp luyện được, mỗi loại một viên. */
  supportPills(rng: Rng): SupportPill[] {
    return TRIBULATION_PILLS.flatMap((p) => {
      const recipe = RECIPES.find((r) => r.id === p.id);
      const quality = recipe && this.brew(rng, recipe);
      return quality ? [{ code: p.id, quality }] : [];
    });
  }

  /** Uống tu vi đan tới khi đan độc quá cao hoặc hết thảo dược; trả tổng tu vi cộng. */
  cultivationPills(rng: Rng, expToNext: number, reserve: string | null): number {
    const kept = new Set(RECIPES.find((r) => r.id === reserve)?.herbs.map((h) => h.herb));
    const recipes = RECIPES.filter((r) => r.effect.kind === "cultivation").sort(
      (a, b) => b.level - a.level,
    );
    let gained = 0;
    while (pillEfficiency(this.toxicity) >= MIN_EFFICIENCY) {
      const recipe = recipes.find(
        (r) =>
          this.canBrew(r) &&
          // Để dành thảo dược cho viên đan đột phá sắp cần.
          r.herbs.every((h) => !kept.has(h.herb) || this.total(h.herb) >= h.qty + 5),
      );
      if (recipe?.effect.kind !== "cultivation") break;
      const q = this.brew(rng, recipe);
      if (!q) continue;
      gained += pillCultivation(recipe.effect.pct, q, expToNext, this.toxicity);
      this.toxicity += pillToxicity(q);
      this.pillsEaten++;
    }
    return gained;
  }

  private total(herb: string): number {
    return byQuality.reduce((n, q) => n + (this.herbs.get(`${herb}|${q}`) ?? 0), 0);
  }

  afterRun(): void {
    this.toxicity = Math.max(0, this.toxicity - ALCHEMY_RULES.toxicity.decayPerRun);
  }

  /** Mua lần lượt từng loại rương cho tới khi hết tiền dành riêng. */
  openChests(rng: Rng, zone: Zone, budget: number): { spent: number; loot: ChestLoot[] } {
    const loot: ChestLoot[] = [];
    let spent = 0;
    for (;;) {
      const chest = CHESTS[this.chestsOpened % CHESTS.length];
      if (!chest || spent + chestPrice(chest, zone) > budget) return { spent, loot };
      spent += chestPrice(chest, zone);
      this.chestsOpened++;
      const got = openChests(rng, chest, zone, 1);
      if (chest.id === "duoc")
        this.found.push(...chestRecipes(rng, knownRecipes(this.found), zone.tier, 1));
      loot.push(got);
      for (const s of got.stacks)
        if (s.code === PET_EGG) this.hatch(rng, s.quality);
        else if (GAME_DATA.herbs.some((h) => h.id === s.code))
          this.addHerb(s.code, s.quality, s.qty);
    }
  }

  hatch(rng: Rng, quality: QualityId): void {
    const pet = hatchPet(rng);
    const mine = this.pets.find((p) => p.id === pet.id);
    if (!mine) this.pets.push({ id: pet.id, quality, exp: 0, slot: null });
    else {
      const m = mergeCopy(mine.quality, quality);
      const fed = feedPet(
        pet,
        { quality: m.main, exp: mine.exp },
        { code: spareCode(pet.id), quality: m.spare, qty: 1 },
      );
      this.pets = this.pets.map((p) => (p === mine ? { ...p, quality: m.main, exp: fed.exp } : p));
    }
  }

  /** Con vồ mạnh nhất đi theo. */
  carried(characterId: string): RunPet[] {
    const bite = (p: PetView) => {
      const pet = PETS.find((x) => x.id === p.id);
      return pet ? petBite(pet, p.quality, petLevel(p.exp, p.quality)) : 0;
    };
    const ranked = [...this.pets].sort((a, b) => bite(b) - bite(a));
    return carriedPets(
      ranked.map((p, i) => ({ ...p, slot: i === 0 ? 1 : i === 1 ? 2 : null })),
      characterId,
      GAME_DATA,
    );
  }

  unlockPets(clearedZones: readonly string[]): void {
    const ctx = {
      wins: this.counts.wins ?? 0,
      elitesKilled: this.counts.elites ?? 0,
      clearedZones,
    };
    for (const p of PETS)
      if (!this.pets.some((x) => x.id === p.id) && petUnlock(p, ctx).met)
        this.pets.push({ id: p.id, quality: PET_START_QUALITY, exp: 0, slot: null });
  }

  count(metric: AchievementMetric, n: number): void {
    this.counts[metric] = (this.counts[metric] ?? 0) + n;
  }

  reach(metric: AchievementMetric, n: number): void {
    this.counts[metric] = Math.max(this.counts[metric] ?? 0, n);
  }

  /** Nhận thưởng thành tựu mới đạt. */
  claim(): AchievementReward {
    const out: AchievementReward = {};
    for (const a of ACHIEVEMENTS) {
      const from = this.claimed[a.id] ?? 0;
      const to = tiersReached(a, this.counts[a.metric] ?? 0);
      if (to <= from) continue;
      addReward(out, tierRewards(a, from, to));
      this.claimed[a.id] = to;
    }
    return out;
  }
}
