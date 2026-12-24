import { z } from "zod";
import { ElementId, GearSlot, GearStat, Id } from "../data/schema.ts";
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
  /** Hệ ngũ hành; đồ có từ trước và phần lớn đồ rơi không có. */
  element: ElementId.nullable().default(null),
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

/** Phân giải theo danh sách id, hoặc mọi món dưới một phẩm (không tính đồ khóa, đồ đang mặc). */
export const SalvageRequest = z
  .object({
    ids: z.array(z.uuid()).min(1).max(500).optional(),
    belowQuality: QualityIdSchema.optional(),
  })
  .refine((r) => (r.ids === undefined) !== (r.belowQuality === undefined), {
    message: "cần đúng một trong ids hoặc belowQuality",
  });
export type SalvageRequest = z.infer<typeof SalvageRequest>;

export const EnhanceResult = z.object({
  success: z.boolean(),
  item: ItemView,
  cost: z.object({ tinhThiet: z.number().int(), linhThach: z.number().int() }),
});
export type EnhanceResult = z.infer<typeof EnhanceResult>;

export const SalvageResult = z.object({
  salvaged: z.number().int().min(0),
  tinhThiet: z.number().int().min(0),
});
export type SalvageResult = z.infer<typeof SalvageResult>;
