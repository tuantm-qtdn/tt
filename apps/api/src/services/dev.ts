import {
  type DevGrantRequest,
  type DevGrantResult,
  generateItem,
  type ItemView,
  Rng,
  rollQuality,
} from "@tt/shared";
import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { currencies, eventLog, stacks } from "../db/schema.ts";
import { AppError } from "../errors.ts";
import { addItems } from "./inventory.ts";
import { lockPlayer } from "./runs.ts";

/** Chỉ dùng khi phát triển: cho đồ và cộng tài nguyên, có ghi event_log. */
export async function devGrant(
  db: Db,
  req: DevGrantRequest,
  seed: string,
): Promise<DevGrantResult> {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx);
    let granted: ItemView[] = [];
    if (req.items) {
      const rng = Rng.fromSeed(seed);
      const spec = req.items;
      try {
        const drops = Array.from({ length: spec.count }, () =>
          generateItem(rng, {
            quality: spec.quality ?? rollQuality(rng, 0, 1),
            itemLevel: spec.itemLevel,
            ...(spec.element ? { element: spec.element } : {}),
            ...(spec.slot ? { slot: spec.slot } : {}),
            ...(spec.templateId ? { templateId: spec.templateId } : {}),
          }),
        );
        granted = await addItems(tx, p.id, drops);
      } catch (e) {
        if (e instanceof RangeError) throw new AppError("BAD_REQUEST", 400, e.message);
        throw e;
      }
    }
    for (const [code, amount] of Object.entries(req.currencies ?? {})) {
      if (!amount) continue;
      await tx
        .insert(currencies)
        .values({ playerId: p.id, code, amount: String(amount) })
        .onConflictDoUpdate({
          target: [currencies.playerId, currencies.code],
          set: { amount: String(amount) },
        });
    }
    for (const st of req.stacks ?? []) {
      await tx
        .insert(stacks)
        .values({ playerId: p.id, code: st.code, quality: st.quality, qty: st.qty })
        .onConflictDoUpdate({
          target: [stacks.playerId, stacks.code, stacks.quality],
          set: { qty: sql`${stacks.qty} + excluded.qty` },
        });
    }
    await tx.insert(eventLog).values({ playerId: p.id, type: "dev.grant", payload: { req, seed } });
    const rows = await tx.select().from(currencies).where(eq(currencies.playerId, p.id));
    return {
      items: granted,
      currencies: Object.fromEntries(rows.map((r) => [r.code, Number(r.amount)])),
    };
  });
}
