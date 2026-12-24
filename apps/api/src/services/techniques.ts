import {
  canLearnTechnique,
  checkTechniqueSlots,
  type EquippedTechnique,
  gainTechniqueMastery,
  wornTechniques,
  GAME_DATA,
  type LearnTechniqueRequest,
  QUALITIES,
  QualityIdSchema,
  scrollCode,
  TECHNIQUE_RULES,
  techniqueLayerCost,
  techniqueMinRealm,
  type TechniqueResult,
  type TechniqueView,
  REALMS,
} from "@tt/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, stacks, techniques } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { highestRealmOf, unlockedCharacter, updateCharacter } from "./characters.ts";
import { lockPlayer, type Tx } from "./runs.ts";

type Row = typeof techniques.$inferSelect;

export const toTechniqueView = (r: Row): TechniqueView => ({
  techniqueId: r.techniqueId,
  quality: QualityIdSchema.parse(r.quality),
  layer: r.layer,
  mastery: r.mastery,
});

const tier = (q: string) => QUALITIES.find((x) => x.id === q)?.tier ?? 0;
const definition = (id: string) => {
  const t = GAME_DATA.techniques.find((x) => x.id === id);
  if (!t) throw new AppError("BAD_REQUEST", 400, `Không có công pháp "${id}"`);
  return t;
};

export async function listTechniques(db: Db | Tx, playerId: string): Promise<TechniqueView[]> {
  const rows = await db.select().from(techniques).where(eq(techniques.playerId, playerId));
  const order = new Map(GAME_DATA.techniques.map((t, i) => [t.id, i]));
  return rows
    .map(toTechniqueView)
    .sort((a, b) => (order.get(a.techniqueId) ?? 0) - (order.get(b.techniqueId) ?? 0));
}

/** Công pháp một tu sĩ đang lắp (characters.techniques), đưa vào computeStats khi vào trận. */
export async function equippedTechniques(
  tx: Tx,
  playerId: string,
  ids: readonly string[],
): Promise<EquippedTechnique[]> {
  return wornTechniques(await listTechniques(tx, playerId), ids).filter((t) =>
    GAME_DATA.techniques.some((d) => d.id === t.techniqueId),
  );
}

async function own(tx: Tx, playerId: string, techniqueId: string): Promise<Row> {
  const [row] = await tx
    .select()
    .from(techniques)
    .where(and(eq(techniques.playerId, playerId), eq(techniques.techniqueId, techniqueId)))
    .for("update");
  if (!row) throw new AppError("TECHNIQUE_NOT_LEARNED", 404, "Chưa học công pháp này");
  return row;
}

/**
 * POST /techniques/learn: dùng một bí tịch. Học lại công pháp đã có bằng bí tịch phẩm cao hơn thì
 * nâng phẩm, giữ tầng.
 */
export async function learnTechnique(db: Db, req: LearnTechniqueRequest): Promise<TechniqueResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const def = definition(req.techniqueId);
    if (!canLearnTechnique(await highestRealmOf(tx, p.id), req.quality)) {
      const need = REALMS[techniqueMinRealm(req.quality)]?.name ?? "";
      throw new AppError("REALM_TOO_LOW", 403, `Cần đạt ${need} mới học được công pháp phẩm này`);
    }
    const [existing] = await tx
      .select()
      .from(techniques)
      .where(and(eq(techniques.playerId, p.id), eq(techniques.techniqueId, def.id)))
      .for("update");
    if (existing && tier(existing.quality) >= tier(req.quality))
      throw new AppError("TECHNIQUE_KNOWN", 409, "Đã học công pháp này ở phẩm bằng hoặc cao hơn");

    const code = scrollCode(def.id);
    const [used] = await tx
      .update(stacks)
      .set({ qty: sql`${stacks.qty} - 1` })
      .where(
        and(
          eq(stacks.playerId, p.id),
          eq(stacks.code, code),
          eq(stacks.quality, req.quality),
          sql`${stacks.qty} > 0`,
        ),
      )
      .returning();
    if (!used) throw new AppError("NO_SCROLL", 409, "Không có bí tịch này");

    const [row] = existing
      ? await tx
          .update(techniques)
          .set({ quality: req.quality })
          .where(and(eq(techniques.playerId, p.id), eq(techniques.techniqueId, def.id)))
          .returning()
      : await tx
          .insert(techniques)
          .values({ playerId: p.id, techniqueId: def.id, quality: req.quality })
          .returning();
    if (!row) throw new Error("không lưu được công pháp");
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "technique.learned",
      payload: { techniqueId: def.id, quality: req.quality, from: existing?.quality ?? null },
    });
    return { technique: toTechniqueView(row), cost: 0 };
  });
}

/** POST /techniques/:id/equip: tu sĩ lắp công pháp, không vượt số ô của loại đó (mục 1.6). */
export async function equipTechnique(
  db: Db,
  techniqueId: string,
  characterId: string,
): Promise<TechniqueResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await own(tx, p.id, techniqueId);
    const c = await unlockedCharacter(tx, p.id, characterId);
    if (!c.techniques.includes(techniqueId)) {
      const worn = await equippedTechniques(tx, p.id, c.techniques);
      const kind = definition(techniqueId).kind;
      // Loại chỉ có một ô thì thay luôn cuốn đang lắp.
      const kept =
        TECHNIQUE_RULES.slots[kind] === 1
          ? worn.filter((t) => definition(t.techniqueId).kind !== kind)
          : worn;
      const list = [...kept, row].map((t) => ({
        techniqueId: t.techniqueId,
        kind: definition(t.techniqueId).kind,
      }));
      if (checkTechniqueSlots(list)) {
        throw new AppError(
          "SLOT_FULL",
          409,
          `Đã lắp đủ ${TECHNIQUE_RULES.slots[kind]} ô loại này, tháo bớt trước`,
        );
      }
      await updateCharacter(tx, p.id, characterId, {
        techniques: list.map((t) => t.techniqueId),
      });
    }
    return { technique: toTechniqueView(row), cost: 0 };
  });
}

export async function unequipTechnique(
  db: Db,
  techniqueId: string,
  characterId: string,
): Promise<TechniqueResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await own(tx, p.id, techniqueId);
    const c = await unlockedCharacter(tx, p.id, characterId);
    await updateCharacter(tx, p.id, characterId, {
      techniques: c.techniques.filter((id) => id !== techniqueId),
    });
    return { technique: toTechniqueView(row), cost: 0 };
  });
}

/** POST /techniques/:id/main: đặt công pháp công kích đang lắp làm chủ tu (đứng đầu danh sách). */
export async function setMainTechnique(
  db: Db,
  techniqueId: string,
  characterId: string,
): Promise<TechniqueResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await own(tx, p.id, techniqueId);
    const c = await unlockedCharacter(tx, p.id, characterId);
    if (definition(techniqueId).kind !== "cong-kich" || !c.techniques.includes(techniqueId))
      throw new AppError(
        "BAD_REQUEST",
        400,
        "Chỉ công pháp công kích đang lắp mới làm chủ tu được",
      );
    await updateCharacter(tx, p.id, characterId, {
      techniques: [techniqueId, ...c.techniques.filter((id) => id !== techniqueId)],
    });
    return { technique: toTechniqueView(row), cost: 0 };
  });
}

/** Sau trận: công pháp đã lắp lúc vào trận nhận điểm thành thục, đủ thì lên tầng. */
export async function trainTechniques(
  tx: Tx,
  playerId: string,
  ids: readonly string[],
  gain: number,
): Promise<{ techniqueId: string; layerBefore: number; layerAfter: number }[]> {
  if (gain <= 0) return [];
  const out = [];
  for (const t of wornTechniques(await listTechniques(tx, playerId), ids)) {
    const next = gainTechniqueMastery(t, gain);
    await tx
      .update(techniques)
      .set({ layer: next.layer, mastery: next.mastery })
      .where(and(eq(techniques.playerId, playerId), eq(techniques.techniqueId, t.techniqueId)));
    out.push({ techniqueId: t.techniqueId, layerBefore: t.layer, layerAfter: next.layer });
  }
  return out;
}

/** POST /techniques/:id/upgrade: dùng Ngộ đạo bù phần thành thục còn thiếu để lên một tầng. */
export async function upgradeTechnique(db: Db, techniqueId: string): Promise<TechniqueResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const row = await own(tx, p.id, techniqueId);
    if (row.layer >= TECHNIQUE_RULES.maxLayer)
      throw new AppError("MAX_LAYER", 409, `Đã đạt tầng ${TECHNIQUE_RULES.maxLayer}`);
    const cost = techniqueLayerCost(row.layer, QualityIdSchema.parse(row.quality), row.mastery);
    const [paid] = await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} - ${cost}` })
      .where(
        and(
          eq(currencies.playerId, p.id),
          eq(currencies.code, "ngo-dao"),
          sql`${currencies.amount} >= ${cost}`,
        ),
      )
      .returning();
    if (!paid)
      throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${cost} Ngộ đạo điểm để lên tầng`);
    const [updated] = await tx
      .update(techniques)
      .set({ layer: row.layer + 1, mastery: 0 })
      .where(and(eq(techniques.playerId, p.id), eq(techniques.techniqueId, techniqueId)))
      .returning();
    if (!updated) throw new Error("không lên tầng được");
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "technique.upgraded",
      payload: { techniqueId, from: row.layer, to: updated.layer, cost },
    });
    return { technique: toTechniqueView(updated), cost };
  });
}
