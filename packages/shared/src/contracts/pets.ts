import { z } from "zod";
import { Id } from "../data/schema.ts";
import { QualityIdSchema } from "./common.ts";

/** Linh sủng đang nuôi. Cấp suy ra từ `exp` (petLevel). */
export const PetView = z.object({
  id: Id,
  quality: QualityIdSchema,
  exp: z.number().int().min(0),
  /** 1 là linh sủng chính, 2 chỉ theo Ngự thú sư; null là ở nhà. */
  slot: z.union([z.literal(1), z.literal(2)]).nullable(),
});
export type PetView = z.infer<typeof PetView>;

/** Linh sủng mang vào trận, chụp lại lúc bắt đầu. */
export const RunPet = z.object({
  id: Id,
  quality: QualityIdSchema,
  level: z.number().int().min(1),
});
export type RunPet = z.infer<typeof RunPet>;

export const EquipPetRequest = z.object({
  slot: z.union([z.literal(1), z.literal(2)]).nullable(),
});
export const HatchRequest = z.object({
  quality: QualityIdSchema,
  times: z.number().int().min(1).max(50).default(1),
});
export type HatchRequest = z.infer<typeof HatchRequest>;
export const HatchResult = z.object({
  hatched: z.array(z.object({ petId: Id, quality: QualityIdSchema, isNew: z.boolean() })),
});
export type HatchResult = z.infer<typeof HatchResult>;

/** Ghép các con cùng phẩm `quality` lên một bậc. */
export const FusePetRequest = z.object({ quality: QualityIdSchema });
export const FeedPetRequest = z.object({
  /** Mã thảo dược hoặc mã con trùng trong kho chồng. */
  code: Id,
  quality: QualityIdSchema,
  qty: z.number().int().min(1).max(999),
});
export type FeedPetRequest = z.infer<typeof FeedPetRequest>;
export const FeedPetResult = z.object({
  /** Số thật sự đã ăn: dừng khi đầy cấp. */
  used: z.number().int().min(0),
  exp: z.number().int().min(0),
  stones: z.number().int().min(0),
  level: z.number().int().min(1),
});
export type FeedPetResult = z.infer<typeof FeedPetResult>;
