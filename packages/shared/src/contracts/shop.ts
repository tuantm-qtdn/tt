import { z } from "zod";
import { Id } from "../data/schema.ts";
import { CHEST_IDS, CHEST_TIMES } from "../data/shop.ts";
import { QualityIdSchema } from "./common.ts";
import { ItemView } from "./items.ts";

/** POST /shop/open: mua và mở ngay `times` rương. */
export const OpenChestRequest = z.object({
  chestId: z.enum(CHEST_IDS),
  times: z.literal(CHEST_TIMES),
});
export type OpenChestRequest = z.infer<typeof OpenChestRequest>;

export const OpenChestResult = z.object({
  chestId: z.enum(CHEST_IDS),
  times: z.number().int().min(1),
  zoneId: Id,
  cost: z.number().int().min(0),
  items: z.array(ItemView),
  /** Đan phương mới, đã học luôn. */
  recipes: z.array(Id).default([]),
  stacks: z.array(z.object({ code: Id, quality: QualityIdSchema, qty: z.number().int().min(1) })),
});
export type OpenChestResult = z.infer<typeof OpenChestResult>;
