import { z } from "zod";

const EnvSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  /**
   * Mật khẩu duy nhất để vào game (mục 2.6). Bỏ trống thì server vẫn chạy nhưng không đăng nhập
   * được, để bản deploy không sập khi chưa đặt biến này.
   */
  APP_PASSWORD: z.string().min(8).optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Biến môi trường không hợp lệ: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
