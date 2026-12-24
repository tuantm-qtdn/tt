import { z } from "zod";
import { ElementId, GearSlot, Id } from "../data/schema.ts";
import { CurrencyCode, QualityIdSchema } from "./common.ts";
import { ItemView } from "./items.ts";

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
        element: ElementId.optional(),
        itemLevel: z.number().int().min(0).max(200).default(0),
      })
      .optional(),
    currencies: z.partialRecord(CurrencyCode, z.number().int().min(0).max(1e9)).optional(),
    /** Cộng vào kho chồng, vd bí tịch `bi-tich-<mã công pháp>` hoặc đan. */
    stacks: z
      .array(
        z.object({
          code: Id,
          quality: QualityIdSchema,
          qty: z.number().int().min(1).max(999),
        }),
      )
      .max(50)
      .optional(),
  })
  .refine((r) => r.items || r.currencies || r.stacks, {
    message: "Cần items, currencies hoặc stacks",
  });
export type DevGrantRequest = z.infer<typeof DevGrantRequest>;

export const DevGrantResult = z.object({
  items: z.array(ItemView),
  currencies: z.partialRecord(CurrencyCode, z.number()),
});
export type DevGrantResult = z.infer<typeof DevGrantResult>;
