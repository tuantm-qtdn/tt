import { expect, it, vi } from "vitest";
import { ApiError } from "./client.ts";
import { untilAwake } from "./wake.ts";

const down = (status: number) => new ApiError("NETWORK", "lỗi", status);
const now = () => Promise.resolve();

it("máy chủ chưa dậy thì gọi lại tới khi được", async () => {
  const call = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(down(502))
    .mockRejectedValueOnce(down(503))
    .mockResolvedValue("xong");
  await expect(untilAwake(call, now)).resolves.toBe("xong");
  expect(call).toHaveBeenCalledTimes(3);
});

it("mất mạng hoặc chưa đăng nhập thì báo ngay, không chờ", async () => {
  for (const e of [down(0), new ApiError("UNAUTHORIZED", "chưa đăng nhập", 401)]) {
    const call = vi.fn<() => Promise<string>>().mockRejectedValue(e);
    await expect(untilAwake(call, now)).rejects.toBe(e);
    expect(call).toHaveBeenCalledTimes(1);
  }
});

it("chờ quá lâu thì thôi", async () => {
  vi.useFakeTimers();
  const call = vi.fn<() => Promise<string>>().mockRejectedValue(down(503));
  const wait = (ms: number) => {
    vi.advanceTimersByTime(ms);
    return Promise.resolve();
  };
  await expect(untilAwake(call, wait)).rejects.toMatchObject({ status: 503 });
  expect(call.mock.calls.length).toBeGreaterThan(20);
  vi.useRealTimers();
});
