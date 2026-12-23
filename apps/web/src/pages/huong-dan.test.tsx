import { GAME_DATA } from "@tt/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GUIDE, GuideSections } from "./huong-dan-noi-dung.tsx";
import { MODES } from "./mode-text.ts";

const html = renderToStaticMarkup(<GuideSections sections={GUIDE} openId="bat-dau" />);

describe("hướng dẫn chơi", () => {
  it("mỗi mục một id riêng, chỉ mở sẵn mục được chọn", () => {
    expect(new Set(GUIDE.map((s) => s.id)).size).toBe(GUIDE.length);
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1);
  });

  it("có đủ giới, chế độ và công thức dung hợp trong dữ liệu", () => {
    const skills = [...GAME_DATA.activeSkills, ...GAME_DATA.passiveSkills];
    const names = [
      ...GAME_DATA.zones.map((z) => z.name),
      ...MODES.map((m) => m.name),
      ...GAME_DATA.fusions.flatMap((f) =>
        [f.skill, f.passive, f.result].map((id) => skills.find((s) => s.id === id)?.name ?? id),
      ),
    ];
    for (const n of names) expect(html).toContain(n);
  });

  it("không lộ giá trị hỏng", () => {
    expect(html).not.toMatch(/undefined|NaN|null/);
  });
});
