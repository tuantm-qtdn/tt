import {
  type ActiveRun,
  GAME_DATA,
  PlayerRunStatsSchema,
  REALMS,
  Rng,
  type RunMode,
  type RunOutcome,
  type RunResult,
  ALCHEMY_RULES,
  bossRecipe,
  type QualityId,
  playSecOf,
  scrollCode,
  computeRunRewards,
  NO_MISSES,
  RARE_FROM_TIER,
  rareMult,
  type RareMisses,
  rollRareScrolls,
  scrollTechnique,
  computeStats,
  pendingDaoSeeds,
  furnaceOfZone,
  knownRecipes,
  gainCultivation,
  carriedPets,
  makeCatalog,
  PET_EGG,
  validateRunResult,
  type CustomRules,
  type DailyView,
  ModeRules,
  cultivationMultOf,
  NORMAL_RULES,
  dailyChallenge,
  modeRules,
  DIFFICULTIES,
  difficultyOf,
  difficultyUnlocked,
  zoneBefore,
  zoneUnlocked,
  modeZone,
  vnDate,
  newDaoCompletions,
  towerFirstClear,
  towerFloorNo,
  towerRewarded,
  towerStage,
  towerUnlocked,
  techniqueMasteryGain,
} from "@tt/shared";
import { and, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/client.ts";
import {
  buffs,
  characters,
  currencies,
  eventLog,
  players,
  runs,
  stacks,
  techniques,
  zoneProgress,
} from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { ownPlayer } from "../session.ts";
import { playerRecords, unlockedCharacter, updateCharacter } from "./characters.ts";
import { spiritRootOf } from "./spirit-root.ts";
import { addItems, equippedGear } from "./inventory.ts";
import { equippedTechniques, trainTechniques } from "./techniques.ts";
import { ownedMeta } from "./meta.ts";
import { listPets } from "./pets.ts";
import { doneDao, openedMeridians } from "./meridians.ts";
import { countDeeds, dropShards, legendaryOf } from "./wardrobe.ts";

const catalog = makeCatalog(GAME_DATA);

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export async function lockPlayer(tx: Tx) {
  const [p] = await tx.select().from(players).where(ownPlayer()).for("update");
  if (!p) throw new AppError("PLAYER_NOT_FOUND", 404, "Chưa có hồ sơ");
  return p;
}

const Loadout = z.object({
  stats: PlayerRunStatsSchema,
  buffs: z.array(z.object({ code: z.string(), value: z.number() })),
  rules: ModeRules.default(NORMAL_RULES),
  /** Công pháp đang lắp lúc vào trận, để cộng thành thục khi xong. */
  techniques: z.array(z.string()).default([]),
});

const zoneProgressOf = (tx: Db | Tx, playerId: string) =>
  tx.select().from(zoneProgress).where(eq(zoneProgress.playerId, playerId));

/** Thử thách ngày của người chơi: bốc tu sĩ đã mở rồi bốc giới tu sĩ đó vào được. */
export async function dailyFor(tx: Db | Tx, p: { id: string }, now: number): Promise<DailyView> {
  const date = vnDate(now);
  const rows = await tx
    .select({ id: characters.characterId, realmLevel: characters.realmLevel })
    .from(characters)
    .where(and(eq(characters.playerId, p.id), eq(characters.unlocked, true)));
  const chars = rows
    .map((c) => c.id)
    .sort(
      (a, b) =>
        GAME_DATA.characters.findIndex((c) => c.id === a) -
        GAME_DATA.characters.findIndex((c) => c.id === b),
    );
  const progress = await zoneProgressOf(tx, p.id);
  const d = dailyChallenge(date, chars, (id) => {
    const realm = rows.find((c) => c.id === id)?.realmLevel ?? 0;
    // Giới đã mở, nhưng vừa sức tu sĩ được bốc: người chơi không tự chọn nên không đẩy vào giới quá khó.
    return GAME_DATA.zones
      .filter((z) => realm >= z.unlockRealm && zoneUnlocked(z.id, progress))
      .map((z) => z.id);
  });
  const [done] = await tx
    .select({ id: runs.id })
    .from(runs)
    .where(
      and(
        eq(runs.playerId, p.id),
        eq(runs.mode, "ngay"),
        eq(runs.seed, d.seed),
        sql`${runs.result} is not null`,
      ),
    )
    .limit(1);
  return { date, ...d, completed: Boolean(done) };
}

export async function getDaily(db: Db, now: number): Promise<DailyView> {
  const [p] = await db.select().from(players).where(ownPlayer());
  if (!p) throw new AppError("PLAYER_NOT_FOUND", 404, "Chưa có hồ sơ");
  return dailyFor(db, p, now);
}

export function toActiveRun(r: typeof runs.$inferSelect): ActiveRun {
  const loadout = Loadout.safeParse(r.loadout);
  // Trận tạo trước T12 không có loadout: dùng chỉ số gốc.
  const fallback = PlayerRunStatsSchema.parse(
    computeStats({ realmLevel: 0, buffs: [] }, GAME_DATA),
  );
  return {
    stats: loadout.success ? loadout.data.stats : fallback,
    buffs: loadout.success ? loadout.data.buffs : [],
    rules: loadout.success ? loadout.data.rules : NORMAL_RULES,
    id: r.id,
    zoneId: r.zoneId,
    characterId: r.characterId,
    mode: r.mode as RunMode,
    seed: r.seed,
    startedAt: r.startedAt.toISOString(),
  };
}

/**
 * Một phút chơi tốn ít nhất một phút ngoài đời, nên kết quả báo chơi lâu hơn thời gian từ lúc vào
 * trận là bịa. Đồng hồ trận khi tăng tốc bị chặn theo số phút chơi ở validateRunResult. Nới 5% và 15 giây cho đồng hồ lệch.
 */
async function assertPlayable(tx: Tx, runId: string, playSec: number): Promise<void> {
  const [r] = await tx.execute<{ sec: number }>(
    sql`select extract(epoch from clock_timestamp() - started_at)::float as sec from runs where id = ${runId}`,
  );
  if (playSec > (r?.sec ?? 0) * 1.05 + 15)
    throw new AppError(
      "RUN_RESULT_INVALID",
      422,
      "Kết quả không hợp lệ: trận dài hơn thời gian thật đã trôi qua",
    );
}

/** POST /runs: kiểm tra giới đã mở, tu sĩ đã mở, chưa có trận đang chơi. */
export async function startRun(
  db: Db,
  input: { zoneId: string; characterId: string; mode: RunMode; custom?: CustomRules | undefined },
  randomSeed: string,
  now: number = Date.now(),
): Promise<ActiveRun> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    // Thử thách ngày: giới, tu sĩ, seed và quy tắc do server bốc theo ngày (mục 1.8c).
    let req = input;
    let seed = randomSeed;
    let rules = modeRules(input.mode, input.custom);
    if (input.mode === "ngay") {
      const d = await dailyFor(tx, p, now);
      req = { ...input, zoneId: d.zoneId, characterId: d.characterId };
      seed = d.seed;
      rules = d.completed ? { ...d.rules, rewardMult: 1 } : d.rules;
    }
    const ch = await unlockedCharacter(tx, p.id, req.characterId);
    const owed = pendingDaoSeeds(ch.daoSeeds, ch.realmLevel, GAME_DATA)[0];
    if (owed)
      throw new AppError(
        "DAO_SEED_PENDING",
        409,
        `${GAME_DATA.characters.find((c) => c.id === ch.characterId)?.name} cần chọn Đạo chủng ${owed.realm.majorName} trước khi vào trận`,
      );
    const zone = GAME_DATA.zones.find((z) => z.id === req.zoneId);
    if (!zone) throw new AppError("BAD_REQUEST", 400, `Không có giới "${req.zoneId}"`);
    if (input.mode === "leo-thap") {
      // Trọng mở theo tháp, không theo cảnh giới.
      const rows = await tx
        .select({ zoneId: zoneProgress.zoneId })
        .from(zoneProgress)
        .where(
          and(
            eq(zoneProgress.playerId, p.id),
            eq(zoneProgress.mode, "leo-thap"),
            eq(zoneProgress.cleared, true),
          ),
        );
      const cleared = rows.map((r) => r.zoneId);
      if (!towerUnlocked(GAME_DATA.zones, cleared, zone.id))
        throw new AppError("MODE_LOCKED", 403, "Cần phá trọng tháp bên dưới trước");
    } else if (input.mode !== "ngay") {
      const progress = await zoneProgressOf(tx, p.id);
      if (!zoneUnlocked(zone.id, progress))
        throw new AppError(
          "ZONE_LOCKED",
          403,
          `${zone.name} mở sau khi phá đảo ${zoneBefore(zone.id)?.name}`,
        );
      const difficulty = difficultyOf(input.mode);
      if (difficulty && !difficultyUnlocked(input.mode, zone.id, progress)) {
        const before = DIFFICULTIES[DIFFICULTIES.indexOf(difficulty) - 1]?.name ?? "Lịch luyện";
        throw new AppError(
          "MODE_LOCKED",
          403,
          `${difficulty.name} mở sau khi phá đảo ${before} ở giới này`,
        );
      }
    }

    const [playing] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(and(eq(runs.playerId, p.id), eq(runs.status, "active")));
    if (playing) throw new AppError("RUN_ALREADY_ACTIVE", 409, "Đang có một trận chưa kết thúc");

    // Buff (đan, Tâm ma) dùng cho trận này: chụp vào loadout rồi trừ một lượt.
    // Buff tính theo giờ thì không trừ, chỉ dọn khi đã hết hạn.
    const mine = and(
      eq(buffs.playerId, p.id),
      or(isNull(buffs.characterId), eq(buffs.characterId, req.characterId)),
    );
    await tx.delete(buffs).where(and(mine, lte(buffs.expiresAt, new Date())));
    const active = await tx
      .select()
      .from(buffs)
      .where(and(mine, gt(buffs.runsLeft, 0)));
    const used = active.map((b) => ({ code: b.code, value: Number(b.value) }));
    const gear = await equippedGear(tx, p.id, req.characterId);
    const stats = computeStats(
      {
        characterId: req.characterId,
        realmLevel: ch.realmLevel,
        buffs: used,
        gear,
        techniques: await equippedTechniques(tx, p.id, ch.techniques),
        meta: await ownedMeta(tx, p.id),
        pets: carriedPets(await listPets(tx, p.id), req.characterId, GAME_DATA),
        daoSeeds: ch.daoSeeds,
        meridians: { characterId: req.characterId, opened: openedMeridians(ch.meridians) },
        daoTam: { characterId: req.characterId, done: doneDao(ch.daoHeart) },
        spiritRoot: spiritRootOf(ch, p).elements,
        legendary: legendaryOf(ch.wardrobe),
      },
      GAME_DATA,
    );
    if (active.length > 0) {
      await tx
        .update(buffs)
        .set({ runsLeft: sql`${buffs.runsLeft} - 1` })
        .where(and(mine, isNull(buffs.expiresAt)));
      await tx.delete(buffs).where(and(mine, lte(buffs.runsLeft, 0)));
    }

    const [run] = await tx
      .insert(runs)
      .values({
        playerId: p.id,
        zoneId: zone.id,
        mode: req.mode,
        characterId: req.characterId,
        seed,
        loadout: { stats, buffs: used, rules, techniques: ch.techniques },
      })
      .returning();
    if (!run) throw new Error("không tạo được trận");
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "run.started",
      payload: { runId: run.id, zoneId: zone.id, characterId: req.characterId, mode: req.mode },
    });
    return toActiveRun(run);
  });
}

const ZERO = {
  cultivationExp: 0,
  spiritStones: 0,
  insight: 0,
  items: [],
  scrolls: [],
  herbs: [],
  eggs: [],
};

/** Thảo dược cùng loại cùng phẩm gộp một dòng. */
function mergeHerbs(list: readonly { herb: string; quality: QualityId }[]) {
  const out = new Map<string, { code: string; quality: QualityId; qty: number }>();
  for (const h of list) {
    const key = `${h.herb}|${h.quality}`;
    const cur = out.get(key);
    if (cur) cur.qty++;
    else out.set(key, { code: h.herb, quality: h.quality, qty: 1 });
  }
  return [...out.values()];
}

/** Trứng cùng phẩm gộp một dòng. */
const mergeEggs = (list: readonly QualityId[]) =>
  [...new Set(list)].map((quality) => ({
    code: PET_EGG,
    quality,
    qty: list.filter((x) => x === quality).length,
  }));

/** Bí tịch cùng loại cùng phẩm gộp một dòng. */
function mergeScrolls(list: readonly { techniqueId: string; quality: QualityId }[]) {
  const out = new Map<string, { code: string; quality: QualityId; qty: number }>();
  for (const s of list) {
    const code = scrollCode(s.techniqueId);
    const key = `${code}|${s.quality}`;
    const cur = out.get(key);
    if (cur) cur.qty++;
    else out.set(key, { code, quality: s.quality, qty: 1 });
  }
  return [...out.values()];
}

/** Số lần trượt bí tịch hiếm, ghi ở trận gần nhất có hạ boss giới rơi được. */
async function rareMissesOf(tx: Tx, playerId: string): Promise<RareMisses> {
  const [last] = await tx
    .select({ misses: sql<RareMisses>`${runs.outcome} -> 'rareMisses'` })
    .from(runs)
    .where(
      and(
        eq(runs.playerId, playerId),
        sql`jsonb_typeof(${runs.outcome} -> 'rareMisses') = 'object'`,
      ),
    )
    .orderBy(desc(runs.startedAt))
    .limit(1);
  return last?.misses ?? NO_MISSES;
}

/** Bí tịch đã học và còn trong túi. */
async function ownedBooks(tx: Tx, playerId: string): Promise<string[]> {
  const learned = await tx
    .select({ id: techniques.techniqueId })
    .from(techniques)
    .where(eq(techniques.playerId, playerId));
  const bag = await tx
    .select({ code: stacks.code })
    .from(stacks)
    .where(and(eq(stacks.playerId, playerId), gt(stacks.qty, 0)));
  return [...learned.map((t) => t.id), ...bag.flatMap((s) => scrollTechnique(s.code) ?? [])];
}

/**
 * Kết thúc trận (finish) hoặc bỏ trận (abandon) theo luồng mục 2.3: khóa người chơi, kiểm tra
 * kết quả, tính thưởng bằng seed thưởng của trận, cộng tu vi, ghi lại. Trận đã kết thúc thì trả lại
 * outcome cũ, nên gửi hai lần chỉ nhận thưởng một lần.
 */
export async function endRun(
  db: Db,
  runId: string,
  input: { kind: "finish"; result: unknown } | { kind: "abandon"; result: RunResult | undefined },
  opts: { checkClock: boolean } = { checkClock: true },
): Promise<RunOutcome> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const [run] = await tx
      .select()
      .from(runs)
      .where(and(eq(runs.id, runId), eq(runs.playerId, p.id)))
      .for("update");
    if (!run) throw new AppError("RUN_NOT_FOUND", 404, "Không có trận này");
    if (run.status !== "active") {
      if (run.outcome) return run.outcome as RunOutcome;
      throw new AppError("RUN_NOT_ACTIVE", 409, "Trận đã kết thúc");
    }

    let result: RunResult | null = null;
    if (input.kind === "finish" || input.result) {
      const raw =
        input.kind === "abandon" && input.result
          ? { ...input.result, status: "retreat" as const }
          : input.result;
      const check = validateRunResult(
        raw,
        {
          zoneId: run.zoneId,
          characterId: run.characterId,
          rules: Loadout.safeParse(run.loadout).data?.rules,
          seed: run.seed,
        },
        catalog,
      );
      if (!check.ok)
        throw new AppError("RUN_RESULT_INVALID", 422, `Kết quả không hợp lệ: ${check.issues[0]}`);
      result = check.result;
      if (opts.checkClock) await assertPlayable(tx, run.id, playSecOf(result));
    }

    const baseZone = GAME_DATA.zones.find((z) => z.id === run.zoneId);
    if (!baseZone) throw new Error(`giới ${run.zoneId} không còn trong dữ liệu`);
    const chRow = await unlockedCharacter(tx, p.id, run.characterId);
    const loadout = Loadout.safeParse(run.loadout);
    const rules = loadout.data?.rules ?? NORMAL_RULES;
    const zone = modeZone(baseZone, rules);
    const raw =
      result && rules.rewardMult > 0
        ? computeRunRewards(
            Rng.fromSeed(run.rewardSeed),
            rules.tower ? towerRewarded(result) : result,
            {
              zone,
              spiritRootElements: spiritRootOf(chRow, p).elements.length,
              // Tâm pháp chụp vào loadout lúc vào trận.
              cultivationBonus: loadout.success ? loadout.data.stats.expPct / 100 : 0,
              luck: (loadout.data?.stats.mods.luck ?? 0) + rules.lootLuck,
              itemLevelBonus: rules.itemLevelBonus,
              minQuality: rules.minQuality,
              stonesPct: loadout.data?.stats.stonesPct ?? 0,
              insightPct: loadout.data?.stats.insightPct ?? 0,
              extraHerbs: loadout.data?.stats.extraHerbs ?? 0,
            },
          )
        : ZERO;
    // Tâm ma gấp đôi, Thử thách ngày lần đầu gấp rưỡi; Tự tạo là luyện tập (rewardMult 0).
    const mult = rules.rewardMult;
    const rewards = {
      ...raw,
      cultivationExp: Math.round(raw.cultivationExp * cultivationMultOf(rules)),
      spiritStones: Math.round(raw.spiritStones * mult),
      insight: Math.round(raw.insight * mult),
    };

    const [prev] = await tx
      .select()
      .from(zoneProgress)
      .where(
        and(
          eq(zoneProgress.playerId, p.id),
          eq(zoneProgress.zoneId, run.zoneId),
          eq(zoneProgress.mode, run.mode),
        ),
      );
    // Phá đảo lần đầu một bậc độ khó: thưởng một lần cho mỗi giới, nhân cấp giới.
    const bonus = result?.status === "victory" ? difficultyOf(run.mode)?.firstClear : undefined;
    let firstClear: RunOutcome["firstClear"] = null;
    if (bonus && !prev?.cleared) {
      firstClear = {
        insight: bonus.insight * zone.tier,
        spiritStones: bonus.spiritStones * zone.tier,
      };
      rewards.insight += firstClear.insight;
      rewards.spiritStones += firstClear.spiritStones;
    }
    // Leo tháp: mỗi tầng vượt lần đầu được thưởng một lần, chết hay rút lui vẫn giữ.
    const floors = rules.tower && result ? (result.floorsCleared ?? 0) : null;
    let tower: RunOutcome["tower"] = null;
    if (floors !== null) {
      const before = prev?.bestFloor ?? 0;
      const first = towerFirstClear(zone, before, floors);
      const stage = towerStage(GAME_DATA.zones, run.zoneId);
      rewards.spiritStones += first.spiritStones;
      rewards.insight += first.insight;
      tower = {
        floor: towerFloorNo(stage, floors),
        bestFloor: towerFloorNo(stage, Math.max(before, floors)),
        newFloors: first.floors,
        spiritStones: first.spiritStones,
        insight: first.insight,
      };
    }

    // Đạo tâm (mục 1.8b): xét trên trận này của đúng tu sĩ, thưởng Ngộ đạo, ghi vào characters.
    const completed = result
      ? newDaoCompletions(
          {
            characterId: run.characterId,
            zoneId: run.zoneId,
            mode: run.mode as RunMode,
            result,
          },
          doneDao(chRow.daoHeart),
          GAME_DATA,
        )
      : [];
    if (completed.length > 0) {
      const stamp = Object.fromEntries(completed.map((c) => [c.id, new Date().toISOString()]));
      await tx
        .update(characters)
        .set({ daoHeart: sql`${characters.daoHeart} || ${JSON.stringify(stamp)}::jsonb` })
        .where(and(eq(characters.playerId, p.id), eq(characters.characterId, run.characterId)));
      rewards.insight += completed.reduce((s, c) => s + c.reward.insight, 0);
    }

    const gain = gainCultivation(
      chRow.realmLevel,
      Number(chRow.cultivationExp),
      rewards.cultivationExp,
      REALMS,
    );
    // Phá đảo giới lần đầu ở bất kỳ chế độ nào (trừ tháp): boss rơi đan lô của giới, nếu có.
    const newZone =
      result?.status === "victory" &&
      run.mode !== "tu-tao" &&
      run.mode !== "leo-thap" &&
      !(await playerRecords(tx, p.id)).clearedZones.includes(run.zoneId);
    const recipe =
      result?.bossKilled && rules.rewardMult > 0
        ? bossRecipe(
            Rng.fromSeed(`${run.rewardSeed}:dan-phuong`),
            knownRecipes(p.recipes),
            baseZone.tier,
            newZone,
          )
        : null;
    const at = { mode: run.mode, zone: baseZone };
    const shards = result?.bossKilled ? dropShards(chRow, at) : null;
    // Mặc đủ bộ này đi gom mảnh bộ kia thì một trận có cả hai, nên tính nối tiếp nhau.
    const deeds = result?.bossKilled
      ? countDeeds({ ...chRow, wardrobe: shards?.wardrobe ?? chRow.wardrobe }, at)
      : null;
    const wardrobe = (deeds ?? shards)?.wardrobe;
    const status = input.kind === "abandon" ? "abandoned" : (result?.status ?? "retreat");
    // Đan đột phá giờ luyện ở Luyện đan; trận cho bí tịch và thảo dược.
    const luck = (loadout.data?.stats.mods.luck ?? 0) + rules.lootLuck;
    const rare =
      result?.bossKilled && rules.rewardMult > 0 && baseZone.tier >= RARE_FROM_TIER
        ? rollRareScrolls(Rng.fromSeed(`${run.rewardSeed}:bi-tich-hiem`), baseZone, {
            misses: await rareMissesOf(tx, p.id),
            owned: await ownedBooks(tx, p.id),
            mult: rareMult(run.mode),
            luck,
          })
        : null;
    const drops = [
      ...mergeScrolls([...rewards.scrolls, ...(rare?.scrolls ?? [])]),
      ...mergeHerbs(rewards.herbs),
      ...mergeEggs(rewards.eggs),
    ];
    const masteryGain =
      result && run.mode !== "tu-tao"
        ? techniqueMasteryGain(playSecOf(result), result.status === "victory")
        : 0;
    const outcome: RunOutcome = {
      runId: run.id,
      status,
      // Đồ rơi nằm ở outcome.items, đã vào túi.
      rewards: {
        cultivationExp: rewards.cultivationExp,
        spiritStones: rewards.spiritStones,
        insight: rewards.insight,
      },
      realmBefore: chRow.realmLevel,
      realmAfter: gain.realmLevel,
      levelsGained: gain.levelsGained,
      atBottleneck: gain.atBottleneck,
      wastedExp: gain.wasted,
      stacks: drops,
      items: await addItems(tx, p.id, rewards.items),
      techniques: await trainTechniques(tx, p.id, loadout.data?.techniques ?? [], masteryGain),
      masteryGain,
      firstClear,
      furnace: newZone ? (furnaceOfZone(run.zoneId)?.id ?? null) : null,
      recipe,
      shards: shards?.drop ?? null,
      phantoms: deeds?.deeds ?? [],
      daoTam: completed.map((c) => ({ id: c.id, name: c.name, insight: c.reward.insight })),
      tower,
      rareMisses: rare?.misses ?? null,
    };
    for (const d of drops) {
      await tx
        .insert(stacks)
        .values({ playerId: p.id, ...d })
        .onConflictDoUpdate({
          target: [stacks.playerId, stacks.code, stacks.quality],
          set: { qty: sql`${stacks.qty} + excluded.qty` },
        });
    }

    await updateCharacter(tx, p.id, run.characterId, {
      realmLevel: gain.realmLevel,
      cultivationExp: String(gain.cultivationExp),
      ...(wardrobe ? { wardrobe } : {}),
    });
    await tx
      .update(players)
      .set({
        // Đan độc giảm một nấc sau mỗi trận (mục 1.7).
        pillToxicity: Math.max(0, p.pillToxicity - ALCHEMY_RULES.toxicity.decayPerRun),
        ...(recipe ? { recipes: [...p.recipes, recipe] } : {}),
        version: p.version + 1,
      })
      .where(eq(players.id, p.id));
    const add = async (code: string, amount: number) => {
      if (amount <= 0) return;
      await tx
        .update(currencies)
        .set({ amount: sql`${currencies.amount} + ${amount}` })
        .where(and(eq(currencies.playerId, p.id), eq(currencies.code, code)));
    };
    await add("linh-thach", rewards.spiritStones);
    await add("ngo-dao", rewards.insight);

    if (result && run.mode !== "tu-tao") {
      // Thông thạo tu sĩ tăng theo số giây đã chơi (mục 1.8b).
      await tx
        .update(characters)
        .set({ masteryExp: sql`${characters.masteryExp} + ${Math.floor(playSecOf(result))}` })
        .where(and(eq(characters.playerId, p.id), eq(characters.characterId, run.characterId)));
      const won = result.status === "victory";
      // Vô tận: kỷ lục là sống lâu nhất; các chế độ khác là phá đảo nhanh nhất.
      const endless = rules.endless;
      const time = won || endless ? Math.round(result.survivedSec) : null;
      await tx
        .insert(zoneProgress)
        .values({
          playerId: p.id,
          zoneId: run.zoneId,
          mode: run.mode,
          cleared: won,
          bestTimeSec: time,
          bestKills: result.kills,
          bestFloor: floors,
        })
        .onConflictDoUpdate({
          target: [zoneProgress.playerId, zoneProgress.zoneId, zoneProgress.mode],
          set: {
            cleared: sql`${zoneProgress.cleared} or excluded.cleared`,
            bestTimeSec: endless
              ? sql`greatest(${zoneProgress.bestTimeSec}, excluded.best_time_sec)`
              : sql`least(${zoneProgress.bestTimeSec}, excluded.best_time_sec)`,
            bestKills: sql`greatest(${zoneProgress.bestKills}, excluded.best_kills)`,
            bestFloor: sql`greatest(${zoneProgress.bestFloor}, excluded.best_floor)`,
          },
        });
      // Kỷ lục mới cho Nhật ký: lần đầu phá đảo, nhanh hơn (hoặc sống lâu hơn ở Vô tận).
      const firstClear = won && !prev?.cleared;
      const better =
        time !== null &&
        prev?.bestTimeSec != null &&
        (endless ? time > prev.bestTimeSec : time < prev.bestTimeSec);
      const higher = floors !== null && floors > (prev?.bestFloor ?? 0);
      if (firstClear || better || higher)
        await tx.insert(eventLog).values({
          playerId: p.id,
          type: "record.new",
          payload: {
            zoneId: run.zoneId,
            mode: run.mode,
            characterId: run.characterId,
            firstClear,
            timeSec: time,
            previousSec: prev?.bestTimeSec ?? null,
            ...(tower ? { floor: tower.bestFloor, higher } : {}),
          },
        });
    }

    await tx
      .update(runs)
      .set({ status, result, outcome, endedAt: new Date() })
      .where(eq(runs.id, run.id));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: input.kind === "abandon" ? "run.abandoned" : "run.finished",
      payload: outcome,
    });
    return outcome;
  });
}
