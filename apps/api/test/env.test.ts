import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/env.ts";

describe("biến môi trường", () => {
  const base = { DATABASE_URL: "postgres://a:b@localhost:5432/c" };

  it.each([undefined, "", "ngan"])(
    "APP_PASSWORD %j không làm server sập, chỉ tắt đăng nhập",
    (v) => {
      const env = loadEnv({ ...base, ...(v === undefined ? {} : { APP_PASSWORD: v }) });
      expect(env.APP_PASSWORD).toBeUndefined();
    },
  );

  it("mật khẩu đủ dài thì giữ nguyên", () => {
    expect(loadEnv({ ...base, APP_PASSWORD: "du-tam-ky-tu" }).APP_PASSWORD).toBe("du-tam-ky-tu");
  });
});
