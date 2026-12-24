import {
  chestRecipes,
  CHESTS,
  chestPrice,
  chestZone,
  GAME_DATA,
  knownRecipes,
  openChests,
  type OpenChestRequest,
  type OpenChestResult,
  Rng,
} from "@tt/shared";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, players, zoneProgress } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { addStacks } from "./alchemy.ts";
import { addItems } from "./inventory.ts";
import { lockPlayer } from "./runs.ts";

/** POST /shop/open: server tự tính giá, trừ linh thạch, rút đồ bằng seed của server. */
export async function openChest(
  db: Db,
  req: OpenChestRequest,
  seed: string,
): Promise<OpenChestResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    const chest = CHESTS.find((c) => c.id === req.chestId);
    if (!chest) throw new AppError("BAD_REQUEST", 400, `Không có rương "${req.chestId}"`);
    const progress = await tx.select().from(zoneProgress).where(eq(zoneProgress.playerId, p.id));
    const zone = chestZone(progress, GAME_DATA.zones);
    const cost = chestPrice(chest, zone, req.times);
    const [paid] = await tx
      .update(currencies)
      .set({ amount: sql`${currencies.amount} - ${cost}` })
      .where(
        and(
          eq(currencies.playerId, p.id),
          eq(currencies.code, "linh-thach"),
          sql`${currencies.amount} >= ${cost}`,
        ),
      )
      .returning();
    if (!paid) throw new AppError("NOT_ENOUGH_CURRENCY", 409, `Cần ${cost} linh thạch`);
    const loot = openChests(Rng.fromSeed(seed), chest, zone, req.times);
    const recipes =
      chest.id === "duoc"
        ? chestRecipes(
            Rng.fromSeed(`${seed}:dan-phuong`),
            knownRecipes(p.recipes),
            zone.tier,
            req.times,
          )
        : [];
    const items = await addItems(tx, p.id, loot.items);
    await addStacks(tx, p.id, loot.stacks);
    await tx
      .update(players)
      .set({ version: p.version + 1, recipes: [...p.recipes, ...recipes] })
      .where(eq(players.id, p.id));
    const result: OpenChestResult = {
      chestId: chest.id,
      times: req.times,
      zoneId: zone.id,
      cost,
      items,
      recipes,
      stacks: [...loot.stacks],
    };
    await tx.insert(eventLog).values({
      playerId: p.id,
      type: "shop.opened",
      // Nhật ký chỉ cần tên và phẩm; chỉ số đầy đủ đã nằm trong bảng items.
      payload: {
        ...result,
        items: items.map((i) => ({ id: i.id, templateId: i.templateId, quality: i.quality })),
        seed,
      },
    });
    return result;
  });
}
