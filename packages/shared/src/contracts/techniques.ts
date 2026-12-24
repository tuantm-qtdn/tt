import { z } from "zod";
import { Id } from "../data/schema.ts";
import { QualityIdSchema } from "./common.ts";

/** Một công pháp đã học (mục 1.6). */
export const TechniqueView = z.object({
  techniqueId: Id,
  quality: QualityIdSchema,
  layer: z.number().int().min(1).max(9),
  /** Điểm thành thục đã tích trong tầng này. */
  mastery: z.number().int().min(0).default(0),
});
export type TechniqueView = z.infer<typeof TechniqueView>;

/** POST /techniques/learn: dùng một bí tịch trong kho. */
export const LearnTechniqueRequest = z.object({ techniqueId: Id, quality: QualityIdSchema });
export type LearnTechniqueRequest = z.infer<typeof LearnTechniqueRequest>;

/** POST /techniques/:id/equip, /unequip và /main (đặt làm chủ tu): mỗi tu sĩ lắp riêng. */
export const EquipTechniqueRequest = z.object({ characterId: Id });
export type EquipTechniqueRequest = z.infer<typeof EquipTechniqueRequest>;

/** POST /techniques/:id/equip kèm `replace`: vào đúng chỗ của cuốn cùng loại đang lắp này. */
export const SwapTechniqueRequest = EquipTechniqueRequest.extend({ replace: Id.optional() });
export type SwapTechniqueRequest = z.infer<typeof SwapTechniqueRequest>;

/** Kết quả học, lắp, tháo, lên tầng: công pháp sau thay đổi. */
export const TechniqueResult = z.object({
  technique: TechniqueView,
  /** Ngộ đạo điểm đã trừ khi lên tầng. */
  cost: z.number().int().min(0).default(0),
});
export type TechniqueResult = z.infer<typeof TechniqueResult>;
