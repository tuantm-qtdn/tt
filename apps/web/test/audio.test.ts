import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSettings } from "../src/audio/audio.ts";
import { MUSIC, SFX } from "../src/audio/tracks.ts";

describe("âm thanh", () => {
  it("mọi bài nhạc và tiếng động đều có file", () => {
    for (const { file } of [...Object.values(MUSIC), ...Object.values(SFX)]) {
      expect(existsSync(new URL(`../public/audio/${file}`, import.meta.url)), file).toBe(true);
    }
  });

  it("mặc định bật, nhớ lựa chọn tắt, chịu được dữ liệu hỏng", () => {
    const on = { music: true, sfx: true };
    expect(parseSettings(null)).toEqual(on);
    expect(parseSettings("{hỏng")).toEqual(on);
    expect(parseSettings("null")).toEqual(on);
    expect(parseSettings('{"music":false}')).toEqual({ music: false, sfx: true });
  });
});
