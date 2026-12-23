import { describe, expect, it } from "vitest";
import { fmtDuration } from "./KyLucPage.tsx";

describe("Kỷ lục", () => {
  it("định dạng thời gian", () => {
    expect(fmtDuration(0)).toBe("0:00");
    expect(fmtDuration(75)).toBe("1:15");
    expect(fmtDuration(3725)).toBe("1:02:05");
  });
});
