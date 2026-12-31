import { z } from "zod";
import { QUALITIES, type QualityId } from "../data/qualities.ts";

export const QualityIdSchema = z.enum(QUALITIES.map((q) => q.id) as [QualityId, ...QualityId[]]);

export const CurrencyCode = z.enum(["linh-thach", "ngo-dao", "tinh-thiet", "thap-an"]);
export type CurrencyCode = z.infer<typeof CurrencyCode>;
