import { z } from "zod";
import { GearSlot, GearStat, Id } from "../data/schema.ts";
import { QualityIdSchema } from "./common.ts";

export const ItemView = z.object({
  id: z.uuid(),
  templateId: Id,
  slot: GearSlot,
  quality: QualityIdSchema,
  itemLevel: z.number().int().min(0),
  enhanceLevel: z.number().int().min(0),
  main: z.array(z.object({ stat: GearStat, value: z.number() })),
  affixes: z.array(z.object({ id: Id, stat: GearStat, value: z.number() })),
  talent: Id.nullable(),
  /** Tu sĩ đang mặc, null nếu nằm trong túi. */
  equippedBy: Id.nullable(),
  locked: z.boolean(),
});
export type ItemView = z.infer<typeof ItemView>;

/** GET /inventory?slot=&quality= */
export const InventoryQuery = z.object({
  slot: GearSlot.optional(),
  quality: QualityIdSchema.optional(),
});
export type InventoryQuery = z.infer<typeof InventoryQuery>;

export const EquipRequest = z.object({ itemId: z.uuid() });
export const UnequipRequest = z.object({ slot: GearSlot });
export const LockRequest = z.object({ locked: z.boolean() });
