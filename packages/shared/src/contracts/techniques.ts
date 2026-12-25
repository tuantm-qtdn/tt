import { z } from "zod";
import { Id } from "../data/schema.ts";
import { TECHNIQUE_BREAKS } from "../data/technique-breaks.ts";
import { QualityIdSchema } from "./common.ts";

/** Hai nhánh đột phá, ý nghĩa tùy loại công pháp (TECHNIQUE_PATHS). */
export const TechniquePathId = z.enum(["a", "b"]);

/** Một công pháp đã học (mục 1.6). */
export const TechniqueView = z.object({
  techniqueId: Id,
  quality: QualityIdSchema,
  layer: z.number().int().min(1).max(9),
  /** Điểm thành thục đã tích trong tầng này. */
  mastery: z.number().int().min(0).default(0),
  /** Số lần đã đột phá sau tầng 9. */
  rank: z.number().int().min(0).max(TECHNIQUE_BREAKS.length).default(0),
  path: TechniquePathId.nullable().default(null),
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

/** POST /techniques/:id/breakthrough: lần đầu phải chọn nhánh, các lần sau giữ nhánh cũ. */
export const BreakTechniqueRequest = z.object({ path: TechniquePathId.optional() });
export type BreakTechniqueRequest = z.infer<typeof BreakTechniqueRequest>;

/** POST /techniques/:id/path: đổi nhánh, tốn linh thạch. */
export const SwitchPathRequest = z.object({ path: TechniquePathId });
export type SwitchPathRequest = z.infer<typeof SwitchPathRequest>;

/** Kết quả học, lắp, tháo, lên tầng: công pháp sau thay đổi. */
export const TechniqueResult = z.object({
  technique: TechniqueView,
  /** Ngộ đạo điểm đã trừ khi lên tầng. */
  cost: z.number().int().min(0).default(0),
});
export type TechniqueResult = z.infer<typeof TechniqueResult>;
