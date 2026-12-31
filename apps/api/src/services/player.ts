import { randomBytes } from "node:crypto";
import {
  CHARACTERS,
  CurrencyCode,
  knownRecipes,
  type GameState,
  ownedFurnaces,
  QualityIdSchema,
  type StoredSpiritRoot,
} from "@tt/shared";
import { and, eq, getTableColumns, gt, isNull, or, sql } from "drizzle-orm";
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
import { ownedMeta, ownedTower } from "./meta.ts";
import { listAchievements } from "./achievements.ts";
import { playerRecords } from "./characters.ts";
import { doneDao, openedMeridians } from "./meridians.ts";
import { wardrobeOf } from "./wardrobe.ts";
import { newSpiritRoot, spiritRootOf } from "./spirit-root.ts";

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
    towerTree,
    achievements,
    furnaceLevels,
  ] = await Promise.all([
    db.select().from(currencies).where(eq(currencies.playerId, p.id)),
    db
      .select({
        ...getTableColumns(characters),
        // Viết tên bảng bằng tay: drizzle bỏ tên bảng trong select một bảng, nên cột sẽ trỏ nhầm sang runs.
        fought: sql<boolean>`exists (select 1 from runs r
          where r.player_id = characters.player_id and r.character_id = characters.character_id)`,
      })
      .from(characters)
      .where(eq(characters.playerId, p.id)),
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
    ownedTower(db, p.id),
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
          spiritRoot: null,
          fought: false,
          meridians: [],
          daoHeart: {},
          wardrobe: {},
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
          spiritRoot: c.unlocked ? viewRoot(c, p) : null,
          meridians: openedMeridians(c.meridians),
          daoTam: doneDao(c.daoHeart),
          wardrobe: wardrobeOf(c.wardrobe),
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
      towerTree,
      records,
      auras: p.auras,
      achievements,
      stacks: stackRows
        .map((x) => ({ code: x.code, quality: QualityIdSchema.parse(x.quality), qty: x.qty }))
        .sort((a, b) => a.code.localeCompare(b.code) || a.quality.localeCompare(b.quality)),
    },
  };
}

/** Đã đánh trận thì không roll lại được nữa, nên báo hết lượt. */
function viewRoot(
  c: Parameters<typeof spiritRootOf>[0] & { fought: boolean },
  p: Parameters<typeof spiritRootOf>[1],
): StoredSpiritRoot {
  const root = spiritRootOf(c, p);
  return c.fought ? { ...root, rerollsLeft: 0 } : root;
}

const STARTERS = CHARACTERS.filter((c) => c.unlock.kind === "default");

/** Cột players.spirit_root bắt buộc có giá trị: ghi linh căn của tu sĩ có sẵn đầu tiên. */
export const starterSpiritRoot = (seed: string): StoredSpiritRoot =>
  newSpiritRoot(seed, STARTERS[0]?.id ?? "");

/** Các dòng ban đầu của một hồ sơ mới: ví rỗng, tu sĩ có sẵn kèm linh căn, dòng nhật ký nhập đạo. */
export async function insertStarterRows(
  tx: Tx,
  playerId: string,
  created: { name: string; seed: string },
): Promise<void> {
  await tx.insert(currencies).values(CurrencyCode.options.map((code) => ({ playerId, code })));
  await tx.insert(characters).values(
    CHARACTERS.map((c) => ({
      playerId,
      characterId: c.id,
      unlocked: STARTERS.includes(c),
      spiritRoot: STARTERS.includes(c) ? newSpiritRoot(created.seed, c.id) : null,
    })),
  );
  await tx.insert(eventLog).values({ playerId, type: "player.created", payload: created });
}

/** POST /player: tạo hồ sơ của người đang đăng nhập, mỗi người một hồ sơ, mở các tu sĩ có sẵn. */
export async function createPlayer(db: Db, name: string, seed: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${PROFILE_LOCK})`);
    const [existing] = await tx.select({ id: players.id }).from(players).where(ownPlayer());
    if (existing) throw new AppError("PLAYER_EXISTS", 409, "Đã có hồ sơ");

    const [p] = await tx
      .insert(players)
      .values({ name, spiritRoot: starterSpiritRoot(seed), accountId: currentSession().accountId })
      .returning({ id: players.id });
    if (!p) throw new Error("không tạo được người chơi");

    await insertStarterRows(tx, p.id, { name, seed });
  });
}
