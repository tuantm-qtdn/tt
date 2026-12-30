import { z } from "zod";
import { Id } from "../data/schema.ts";

/** GET /auth/config (không cần đăng nhập): màn đăng nhập hiện những cách nào. */
export const AuthConfig = z.object({
  google: z.boolean(),
  /** Hồ sơ gốc chưa nối Gmail nên mật khẩu cũ còn dùng được. */
  password: z.boolean(),
});
export type AuthConfig = z.infer<typeof AuthConfig>;

/** GET /account: người chơi đang đăng nhập bằng gì. */
export const AccountView = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("google"), email: z.string().nullable() }),
  z.object({ kind: z.literal("password"), canLink: z.boolean() }),
]);
export type AccountView = z.infer<typeof AccountView>;

/** Tham số `dang-nhap` trên địa chỉ khi Google trả về mà không vào được. */
export const LOGIN_ERRORS = ["loi", "huy", "da-co-ho-so"] as const;
export type LoginError = (typeof LOGIN_ERRORS)[number];

export const LEADERBOARD_SIZE = 50;

/** canh-gioi: tu sĩ cao nhất; thap: tầng Thông Thiên Tháp; vo-tan: sống lâu nhất ở Thiên kiếp vô tận. */
export const LeaderboardId = z.enum(["canh-gioi", "thap", "vo-tan"]);
export type LeaderboardId = z.infer<typeof LeaderboardId>;

export const LeaderboardQuery = z.object({ board: LeaderboardId.default("canh-gioi") });

export const LeaderboardView = z.object({
  board: LeaderboardId,
  rows: z.array(
    z.object({
      rank: z.number().int().min(1),
      name: z.string(),
      /** Bậc cảnh giới, số tầng hoặc số giây, tùy bảng. */
      value: z.number().int().min(0),
      characterId: Id.nullable(),
      zoneId: Id.nullable(),
      me: z.boolean(),
    }),
  ),
});
export type LeaderboardView = z.infer<typeof LeaderboardView>;
