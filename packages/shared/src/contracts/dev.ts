import { z } from "zod";
import { GearSlot } from "../data/schema.ts";
import { QualityIdSchema } from "./common.ts";
import { ItemView } from "./items.ts";
import { CurrencyCode } from "./player.ts";

/**
 * POST /dev/grant (T19): sinh đồ và tài nguyên để test. Route chỉ có khi NODE_ENV=development,
 * ở production không tồn tại.
 */
export const DevGrantRequest = z
  .object({
    items: z
      .object({
        count: z.number().int().min(1).max(50).default(1),
        quality: QualityIdSchema.optional(),
        slot: GearSlot.optional(),
        templateId: z.string().min(1).optional(),
        itemLevel: z.number().int().min(0).max(200).default(0),
      })
      .optional(),
    currencies: z.partialRecord(CurrencyCode, z.number().int().min(0).max(1e9)).optional(),
  })
  .refine((r) => r.items || r.currencies, { message: "Cần items hoặc currencies" });
export type DevGrantRequest = z.infer<typeof DevGrantRequest>;

export const DevGrantResult = z.object({
  items: z.array(ItemView),
  currencies: z.partialRecord(CurrencyCode, z.number()),
});
export type DevGrantResult = z.infer<typeof DevGrantResult>;
