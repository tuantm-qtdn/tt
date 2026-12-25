import { describe, expect, it } from "vitest";
import { entryOf, shouldReload } from "./fresh.ts";

describe("tự lấy bản mới", () => {
  const old = "/assets/index-AAA_1.js";
  const now = "/assets/index-BBB-2.js";
  const base = { running: old, latest: now, tried: null, path: "/", typing: false };

  it("đọc được tên file chính từ trang và từ địa chỉ đầy đủ", () => {
    expect(entryOf(`<script type="module" crossorigin src="${old}"></script>`)).toBe(old);
    expect(entryOf(`https://game.test${now}`)).toBe(now);
    expect(entryOf("<p>Máy chủ đang khởi động</p>")).toBeNull();
  });

  it("có bản mới thì tải lại, trừ khi đang trong trận, đang gõ hoặc đã thử rồi", () => {
    expect(shouldReload(base)).toBe(true);
    expect(shouldReload({ ...base, latest: old })).toBe(false);
    expect(shouldReload({ ...base, latest: null })).toBe(false);
    expect(shouldReload({ ...base, running: null })).toBe(false);
    expect(shouldReload({ ...base, tried: now })).toBe(false);
    expect(shouldReload({ ...base, path: "/run" })).toBe(false);
    expect(shouldReload({ ...base, typing: true })).toBe(false);
  });
});
