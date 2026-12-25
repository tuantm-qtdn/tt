import { z } from "zod";
import { Id } from "../data/schema.ts";

/** Đồ ngoại trang của một tu sĩ, lưu trong characters.wardrobe. */
export const Wardrobe = z.object({
  /** Đang mặc; null là áo gốc, không đeo, không bật. */
  robe: Id.nullable().default(null),
  weapon: Id.nullable().default(null),
  aura: Id.nullable().default(null),
  wing: Id.nullable().default(null),
  trail: Id.nullable().default(null),
  /** Pháp tướng đang bật; null là tắt. Chỉ hiện khi mặc đủ pháp y và vũ khí. */
  phantom: Id.nullable().default(null),
  /** Vẫn có tác dụng vũ khí truyền thuyết nhưng giữ hình vũ khí thường. */
  hideWeapon: z.boolean().default(false),
  /** Pháp y, pháp tướng đã nhận và vũ khí đã đúc. */
  owned: z.array(Id).default([]),
  /** Số mảnh theo mã vũ khí. */
  shards: z.record(Id, z.number().int().min(0)).default({}),
  /** Số boss đã hạ khi mặc đủ bộ, theo mã pháp tướng. */
  deeds: z.record(Id, z.number().int().min(0)).default({}),
});
export type Wardrobe = z.infer<typeof Wardrobe>;

export const EMPTY_WARDROBE: Wardrobe = Wardrobe.parse({});

/** POST /characters/:id/wardrobe: trường nào bỏ trống thì giữ nguyên. */
export const WearRequest = z.object({
  robe: Id.nullable().optional(),
  weapon: Id.nullable().optional(),
  aura: Id.nullable().optional(),
  wing: Id.nullable().optional(),
  trail: Id.nullable().optional(),
  phantom: Id.nullable().optional(),
  hideWeapon: z.boolean().optional(),
});
export type WearRequest = z.infer<typeof WearRequest>;

/** POST /characters/:id/wardrobe/claim: nhận pháp y, pháp tướng hoặc đúc vũ khí truyền thuyết. */
export const ClaimOutfitRequest = z.object({ itemId: Id });
export type ClaimOutfitRequest = z.infer<typeof ClaimOutfitRequest>;

/** Mảnh vũ khí truyền thuyết nhận được sau một trận. */
export const ShardDrop = z.object({
  weaponId: Id,
  qty: z.number().int().min(1),
  /** Số mảnh có sau trận này. */
  total: z.number().int().min(1),
});
export type ShardDrop = z.infer<typeof ShardDrop>;

/** Tiến độ một pháp tướng sau trận hạ được boss khi mặc đủ bộ. */
export const PhantomDeed = z.object({
  id: Id,
  have: z.number().int().min(1),
  need: z.number().int().min(1),
});
export type PhantomDeed = z.infer<typeof PhantomDeed>;
