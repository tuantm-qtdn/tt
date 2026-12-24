import {
  feedPet,
  type FeedPetRequest,
  type FeedPetResult,
  fuseNeed,
  hatchPet,
  type HatchRequest,
  type HatchResult,
  mergeCopy,
  nextQuality,
  type Pet,
  PET_EGG,
  PET_START_QUALITY,
  petLevel,
  petMaxLevel,
  PETS,
  petUnlock,
  type PetView,
  QualityIdSchema,
  type QualityId,
  Rng,
  spareCode,
  foodExp,
} from "@tt/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, spiritPets, stacks } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { playerRecords } from "./characters.ts";
import { lockPlayer, type Tx } from "./runs.ts";

/** Linh sủng đang nuôi. Con tặng sẵn chưa có dòng thì ở Phàm phẩm và theo làm linh sủng chính. */
export async function listPets(db: Db | Tx, playerId: string): Promise<PetView[]> {
  const rows = await db.select().from(spiritPets).where(eq(spiritPets.playerId, playerId));
  const out: PetView[] = [];
  for (const def of PETS) {
    const r = rows.find((x) => x.petId === def.id);
    if (r)
      out.push({
        id: r.petId,
        quality: QualityIdSchema.parse(r.quality),
        exp: r.exp,
        slot: r.slot === 1 || r.slot === 2 ? r.slot : null,
      });
    else if (def.unlock.kind === "default")
      out.push({
        id: def.id,
        quality: PET_START_QUALITY,
        exp: 0,
        slot: rows.some((x) => x.slot === 1) ? null : 1,
      });
  }
  return out;
}

async function save(tx: Tx, playerId: string, v: PetView): Promise<void> {
  const set = { quality: v.quality, exp: v.exp, slot: v.slot };
  await tx
    .insert(spiritPets)
    .values({ playerId, petId: v.id, ...set })
    .onConflictDoUpdate({ target: [spiritPets.playerId, spiritPets.petId], set });
}

function petDef(id: string): Pet {
  const def = PETS.find((p) => p.id === id);
  if (!def) throw new AppError("BAD_REQUEST", 400, `Không có linh sủng "${id}"`);
  return def;
}

async function owned(tx: Tx, playerId: string, id: string): Promise<PetView> {
  const v = (await listPets(tx, playerId)).find((p) => p.id === id);
  if (!v) throw new AppError("PET_NOT_OWNED", 409, "Chưa có linh sủng này");
  return v;
}

async function addStack(tx: Tx, playerId: string, code: string, quality: QualityId, qty: number) {
  await tx
    .insert(stacks)
    .values({ playerId, code, quality, qty })
    .onConflictDoUpdate({
      target: [stacks.playerId, stacks.code, stacks.quality],
      set: { qty: sql`${stacks.qty} + excluded.qty` },
    });
}

/** Trừ kho chồng; trả false nếu không đủ. */
async function takeStack(tx: Tx, playerId: string, code: string, quality: QualityId, qty: number) {
  const [row] = await tx
    .update(stacks)
    .set({ qty: sql`${stacks.qty} - ${qty}` })
    .where(
      and(
        eq(stacks.playerId, playerId),
        eq(stacks.code, code),
        eq(stacks.quality, quality),
        sql`${stacks.qty} >= ${qty}`,
      ),
    )
    .returning();
  return Boolean(row);
}

const log = (tx: Tx, playerId: string, type: string, payload: object) =>
  tx.insert(eventLog).values({ playerId, type, payload });

/** POST /pets/:id/claim: kết khế ước khi đủ điều kiện. */
export async function claimPet(db: Db, id: string): Promise<{ petId: string }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const def = petDef(id);
    if ((await listPets(tx, p.id)).some((x) => x.id === id))
      throw new AppError("PET_OWNED", 409, "Đã có linh sủng này");
    const u = petUnlock(def, await playerRecords(tx, p.id));
    if (!u.met) throw new AppError("UNLOCK_NOT_MET", 409, `Chưa đủ điều kiện: ${u.text}`);
    await save(tx, p.id, { id, quality: PET_START_QUALITY, exp: 0, slot: null });
    await log(tx, p.id, "pet.claimed", { petId: id });
    return { petId: id };
  });
}

/** POST /pets/:id/equip: cho theo ở ô 1 hoặc 2 (con đang ở ô đó đổi chỗ), null là để ở nhà. */
export async function equipPet(db: Db, id: string, slot: 1 | 2 | null): Promise<PetView[]> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    petDef(id);
    const from = (await owned(tx, p.id, id)).slot;
    const next = (await listPets(tx, p.id)).map((v) =>
      v.id === id ? { ...v, slot } : slot !== null && v.slot === slot ? { ...v, slot: from } : v,
    );
    // Bỏ hết ô trước để đổi chỗ không vướng chỉ mục duy nhất.
    await tx.update(spiritPets).set({ slot: null }).where(eq(spiritPets.playerId, p.id));
    for (const v of next) await save(tx, p.id, v);
    return next;
  });
}

/** POST /pets/hatch: ấp trứng. Con đã có thì phẩm cao hơn được giữ nuôi, con kia vào kho. */
export async function hatchEggs(db: Db, req: HatchRequest, seed: string): Promise<HatchResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    if (!(await takeStack(tx, p.id, PET_EGG, req.quality, req.times)))
      throw new AppError("NO_EGG", 409, "Không đủ trứng linh thú phẩm này");
    const rng = Rng.fromSeed(seed);
    const pets = new Map((await listPets(tx, p.id)).map((v) => [v.id, v]));
    const hatched: HatchResult["hatched"] = [];
    for (let i = 0; i < req.times; i++) {
      const def = hatchPet(rng);
      const have = pets.get(def.id);
      hatched.push({ petId: def.id, quality: req.quality, isNew: !have });
      if (!have) {
        const v: PetView = { id: def.id, quality: req.quality, exp: 0, slot: null };
        pets.set(def.id, v);
        await save(tx, p.id, v);
        continue;
      }
      const m = mergeCopy(have.quality, req.quality);
      if (m.main !== have.quality) {
        const v = { ...have, quality: m.main };
        pets.set(def.id, v);
        await save(tx, p.id, v);
      }
      await addStack(tx, p.id, spareCode(def.id), m.spare, 1);
    }
    await log(tx, p.id, "pet.hatched", { hatched, seed });
    return { hatched };
  });
}

/** POST /pets/:id/fuse: ba con cùng phẩm thành một con phẩm trên, giữ nguyên kinh nghiệm. */
export async function fusePet(
  db: Db,
  id: string,
  quality: QualityId,
): Promise<{ petId: string; to: QualityId }> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    petDef(id);
    const v = await owned(tx, p.id, id);
    const need = fuseNeed(v.quality, quality);
    const to = nextQuality(quality);
    if (need === null || to === null)
      throw new AppError("PET_MAX", 409, "Không dung hợp lên phẩm cao hơn được nữa");
    if (!(await takeStack(tx, p.id, spareCode(id), quality, need)))
      throw new AppError("NOT_ENOUGH_COPIES", 409, `Cần ${need} con trùng cùng phẩm`);
    if (quality === v.quality) await save(tx, p.id, { ...v, quality: to });
    else await addStack(tx, p.id, spareCode(id), to, 1);
    await log(tx, p.id, "pet.fused", { petId: id, from: quality, to, main: quality === v.quality });
    return { petId: id, to };
  });
}

/** POST /pets/:id/feed: cho ăn thảo dược hoặc con trùng, trừ linh thạch theo kinh nghiệm nhận. */
export async function feed(db: Db, id: string, req: FeedPetRequest): Promise<FeedPetResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const def = petDef(id);
    const v = await owned(tx, p.id, id);
    if (foodExp(def, req.code, req.quality) === 0)
      throw new AppError("BAD_REQUEST", 400, "Linh sủng không ăn thứ này");
    const r = feedPet(def, v, req);
    if (r.used === 0)
      throw new AppError(
        "PET_MAX",
        409,
        `Đã đạt cấp ${petMaxLevel(v.quality)}, dung hợp lên phẩm cao hơn để nuôi tiếp`,
      );
    if (!(await takeStack(tx, p.id, req.code, req.quality, r.used)))
      throw new AppError("NOT_ENOUGH_HERBS", 409, "Không đủ thức ăn");
    const [paid] = await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} - ${r.stones}` })
      .where(
        and(
          eq(currencies.playerId, p.id),
          eq(currencies.code, "linh-thach"),
          sql`${currencies.amount} >= ${r.stones}`,
        ),
      )
      .returning();
    if (!paid) throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${r.stones} linh thạch`);
    await save(tx, p.id, { ...v, exp: r.exp });
    const from = petLevel(v.exp, v.quality);
    const level = petLevel(r.exp, v.quality);
    if (level > from) await log(tx, p.id, "pet.levelled", { petId: id, from, to: level });
    return { ...r, level };
  });
}
