import { z } from "zod";

export const MIN_PASSWORD = 8;

const optional = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

const EnvSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /**
   * Mật khẩu vào hồ sơ gốc khi hồ sơ đó chưa nối Gmail, ít nhất 8 ký tự. Bỏ trống, rỗng hoặc quá ngắn thì
   * server vẫn chạy nhưng không đăng nhập được, để bản deploy không sập vì biến này.
   */
  APP_PASSWORD: z
    .string()
    .optional()
    .transform((v) => (v && v.length >= MIN_PASSWORD ? v : undefined)),
  /** OAuth client trong Google Cloud. Thiếu một trong hai thì ẩn nút đăng nhập Google. */
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  /** Địa chỉ người chơi mở game. Trên Render bỏ trống được, vì có sẵn RENDER_EXTERNAL_URL. */
  PUBLIC_URL: optional,
  RENDER_EXTERNAL_URL: optional,
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Biến môi trường không hợp lệ: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

/** Địa chỉ Google trả người chơi về; phải khai đúng địa chỉ này trong Google Cloud. */
export function googleRedirectUri(env: Env): string {
  const base = env.PUBLIC_URL ?? env.RENDER_EXTERNAL_URL ?? "http://localhost:5173";
  return new URL("/api/v1/auth/google/callback", base).toString();
}
