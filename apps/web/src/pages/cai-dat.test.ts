import { describe, expect, it } from "vitest";
import { fmtBytes } from "./CaiDatPage.tsx";
import { journalLine } from "./journal-text.ts";

describe("Cài đặt", () => {
  it("kích thước", () => {
    expect(fmtBytes(500)).toBe("500 B");
    expect(fmtBytes(20_480)).toBe("20 KB");
    expect(fmtBytes(3 * 1024 * 1024)).toBe("3 MB");
    expect(fmtBytes(3.5 * 1024 * 1024)).toBe("3,5 MB");
  });
  it("nhật ký ghi khôi phục", () => {
    expect(journalLine({ id: 1, type: "save.imported", createdAt: "", payload: {} })?.text).toBe(
      "Đã nhập file save.",
    );
  });
});
