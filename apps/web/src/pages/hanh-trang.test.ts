import { describe, expect, it } from "vitest";
import { shortNumber } from "../app/short-number.ts";
import { fmtStat } from "./HanhTrangPage.tsx";
import { fmtPart, fmtSheet } from "./sheet-text.ts";

describe("số liệu trên giao diện", () => {
  it("định dạng chỉ số kiểu Việt", () => {
    expect(fmtStat("crit", 3.25)).toMatch(/\+3,3%$/);
    expect(fmtSheet("atk", 71.4)).toBe("71,4");
    expect(fmtSheet("moveSpeed", 11)).toBe("+11%");
    expect(fmtSheet("might", -20)).toBe("-20%");
    expect(fmtPart("regen", 1.2)).toBe("+1,2/s");
  });
  it("rút gọn tài nguyên, không làm tròn lên", () => {
    expect(shortNumber(9999)).toBe("9.999");
    expect(shortNumber(12_490)).toBe("12,4K");
    expect(shortNumber(999_999)).toBe("999,9K");
    expect(shortNumber(3_190_000)).toBe("3,1M");
  });
});
