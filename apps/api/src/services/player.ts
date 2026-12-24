import { randomBytes } from "node:crypto";
import {
  CHARACTERS,
  CurrencyCode,
  knownRecipes,
  type GameState,
  ownedFurnaces,
  QualityIdSchema,
  Rng,
  SPIRIT_ROOT_REROLLS,
  StoredSpiritRoot,
  rollSpiritRoot,
} from "@tt/shared";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import {
  buffs,
  characters,
  currencies,
  eventLog,
  players,
  runs,
  stacks,
  zoneProgress,
} from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { currentSession, ownPlayer } from "../session.ts";
import { toActiveRun, type Tx } from "./runs.ts";
import { listTechniques } from "./techniques.ts";
import { furnaceLevelsOf } from "./furnaces.ts";
import { listPets } from "./pets.ts";
import { ownedMeta } from "./meta.ts";
import { listAchievements } from "./achievements.ts";
import { playerRecords } from "./characters.ts";
import { doneDao, openedMeridians } from "./meridians.ts";

/** Seed do server sinh cho mọi lệnh có ngẫu nhiên (mục 2.3). */
export const newSeed = (): string => randomBytes(16).toString("hex");

/** Khóa chung khi tạo hồ sơ hoặc nối hồ sơ gốc, để hai request cùng lúc không tạo hai hồ sơ. */
export const PROFILE_LOCK = 7_301_001;

export async function loadState(db: Db): Promise<GameState> {
  const [p] = await db.select().from(players).where(ownPlayer());
  if (!p) return { player: null };

  // Gọi cùng lúc: mỗi câu là một vòng tới database, xếp hàng thì mọi thao tác đều chậm theo.
  const [
    cur,
    chars,
    zones,
    [active],
    buffRows,
    stackRows,
    records,
    techniques,
    pets,
    meta,
    achievements,
    furnaceLevels,
  ] = await Promise.all([
    db.select().from(currencies).where(eq(currencies.playerId, p.id)),
    db.select().from(characters).where(eq(characters.playerId, p.id)),
    db.select().from(zoneProgress).where(eq(zoneProgress.playerId, p.id)),
    db
      .select()
      .from(runs)
      .where(and(eq(runs.playerId, p.id), eq(runs.status, "active"))),
    db
      .select()
      .from(buffs)
      .where(
        and(
          eq(buffs.playerId, p.id),
          gt(buffs.runsLeft, 0),
          or(isNull(buffs.expiresAt), gt(buffs.expiresAt, new Date())),
        ),
      ),
    db
      .select()
      .from(stacks)
      .where(and(eq(stacks.playerId, p.id), gt(stacks.qty, 0))),
    playerRecords(db, p.id),
    listTechniques(db, p.id),
    listPets(db, p.id),
    ownedMeta(db, p.id),
    listAchievements(db, p.id),
    furnaceLevelsOf(db, p.id),
  ]);

  const wallet = Object.fromEntries(CurrencyCode.options.map((c) => [c, 0])) as Record<
    CurrencyCode,
    number
  >;
  for (const c of cur) {
    const code = CurrencyCode.safeParse(c.code);
    if (code.success) wallet[code.data] = Number(c.amount);
  }
  const order = new Map(CHARACTERS.map((c, i) => [c.id, i]));

  return {
    player: {
      name: p.name,
      spiritRoot: StoredSpiritRoot.parse(p.spiritRoot),
      pillToxicity: p.pillToxicity,
      alchemyExp: p.alchemyExp,
      recipes: knownRecipes(p.recipes),
      furnaces: ownedFurnaces(records.clearedZones, furnaceLevels, p.furnaceId),
      version: p.version,
      currencies: wallet,
      // Tu sĩ thêm vào sau khi tạo hồ sơ chưa có dòng: coi là chưa mở khóa.
      characters: [
        ...chars,
        ...CHARACTERS.filter((d) => !chars.some((c) => c.characterId === d.id)).map((d) => ({
          characterId: d.id,
          unlocked: false,
          realmLevel: 0,
          cultivationExp: "0",
          daoSeeds: [],
          techniques: [],
          masteryExp: "0",
          meridians: [],
          daoHeart: {},
        })),
      ]
        .map((c) => ({
          id: c.characterId,
          unlocked: c.unlocked,
          realmLevel: c.realmLevel,
          cultivationExp: Number(c.cultivationExp),
          daoSeeds: c.daoSeeds,
          techniques: c.techniques,
          masteryExp: Number(c.masteryExp),
          meridians: openedMeridians(c.meridians),
          daoTam: doneDao(c.daoHeart),
        }))
        .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99)),
      zones: zones.map((z) => ({
        zoneId: z.zoneId,
        mode: z.mode,
        cleared: z.cleared,
        bestTimeSec: z.bestTimeSec,
        bestKills: z.bestKills,
        bestFloor: z.bestFloor,
      })),
      activeRun: active ? toActiveRun(active) : null,
      buffs: buffRows.map((b) => ({
        code: b.code,
        value: Number(b.value),
        runsLeft: b.runsLeft,
        characterId: b.characterId,
        expiresAt: b.expiresAt?.toISOString() ?? null,
      })),
      techniques,
      pets,
      meta,
      records,
      achievements,
      stacks: stackRows
        .map((x) => ({ code: x.code, quality: QualityIdSchema.parse(x.quality), qty: x.qty }))
        .sort((a, b) => a.code.localeCompare(b.code) || a.quality.localeCompare(b.quality)),
    },
  };
}

/** Linh căn của hồ sơ mới, còn đủ lượt roll lại. */
export function newSpiritRoot(seed: string): StoredSpiritRoot {
  const root = rollSpiritRoot(Rng.fromSeed(seed));
  return { elements: [...root.elements], rerollsLeft: SPIRIT_ROOT_REROLLS };
}

/** Các dòng ban đầu của một hồ sơ mới: ví rỗng, tu sĩ có sẵn, dòng nhật ký nhập đạo. */
export async function insertStarterRows(
  tx: Tx,
  playerId: string,
  created: { name: string; seed: string; spiritRoot: StoredSpiritRoot },
): Promise<void> {
  await tx.insert(currencies).values(CurrencyCode.options.map((code) => ({ playerId, code })));
  await tx.insert(characters).values(
    CHARACTERS.map((c) => ({
      playerId,
      characterId: c.id,
      unlocked: c.unlock.kind === "default",
    })),
  );
  await tx.insert(eventLog).values({ playerId, type: "player.created", payload: created });
}

/** POST /player: tạo hồ sơ của người đang đăng nhập, mỗi người một hồ sơ, roll linh căn, mở các tu sĩ có sẵn. */
export async function createPlayer(db: Db, name: string, seed: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${PROFILE_LOCK})`);
    const [existing] = await tx.select({ id: players.id }).from(players).where(ownPlayer());
    if (existing) throw new AppError("PLAYER_EXISTS", 409, "Đã có hồ sơ");

    const spiritRoot = newSpiritRoot(seed);
    const [p] = await tx
      .insert(players)
      .values({ name, spiritRoot, accountId: currentSession().accountId })
      .returning({ id: players.id });
    if (!p) throw new Error("không tạo được người chơi");

    await insertStarterRows(tx, p.id, { name, seed, spiritRoot });
  });
}

/** Roll lại linh căn, tối đa SPIRIT_ROOT_REROLLS lần, chỉ trước trận đầu tiên. */
export async function rerollSpiritRoot(db: Db, seed: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(players).where(ownPlayer()).for("update");
    if (!p) throw new AppError("PLAYER_NOT_FOUND", 404, "Chưa có hồ sơ");
    const [played] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(eq(runs.playerId, p.id))
      .limit(1);
    if (played)
      throw new AppError("SPIRIT_ROOT_LOCKED", 409, "Đã vào trận thì không roll lại linh căn được");
    const old = StoredSpiritRoot.parse(p.spiritRoot);
    if (old.rerollsLeft <= 0)
      throw new AppError("NO_SPIRIT_ROOT_REROLLS", 409, "Đã hết lượt roll lại linh căn");

    const root = rollSpiritRoot(Rng.fromSeed(seed));
    const spiritRoot: StoredSpiritRoot = {
      elements: [...root.elements],
      rerollsLeft: old.rerollsLeft - 1,
    };
    await tx
      .update(players)
      .set({ spiritRoot, version: p.version + 1 })
      .where(eq(players.id, p.id));
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "player.spirit_root_rerolled",
      payload: { seed, from: old.elements, to: spiritRoot.elements },
    });
  });
}
