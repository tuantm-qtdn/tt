import { BuffView, buffActive } from "@tt/shared";
import { expect, it } from "vitest";
import { buffLeftText } from "./TamMa.tsx";

it("đếm ngược theo giờ thật; buff theo trận thì ghi số trận", () => {
  const now = Date.parse("2026-01-01T00:00:00Z");
  const demon = BuffView.parse({
    code: "tam-ma",
    value: -20,
    runsLeft: 1,
    expiresAt: "2026-01-01T00:30:00.000Z",
  });
  expect(buffLeftText(demon, now)).toBe("30:00");
  expect(buffLeftText(demon, now + 1_795_000)).toBe("0:05");
  expect(buffActive(demon, now + 1_799_000)).toBe(true);
  expect(buffActive(demon, now + 1_800_000)).toBe(false);
  expect(buffLeftText({ ...demon, expiresAt: null }, now)).toBe("1 trận");
});
