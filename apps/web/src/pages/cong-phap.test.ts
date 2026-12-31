import { describe, expect, it } from "vitest";
import { skillOrigin } from "../game/skill-origin.ts";
import type { Player } from "../api/game.tsx";
import { booksOf, diffLine, effectLines } from "./cong-phap-text.ts";

describe("Công pháp", () => {
  it("hiện hiệu ứng đã tính tầng, phẩm và cùng hệ", () => {
    const t = { techniqueId: "hau-tho-quyet", quality: "pham" as const, layer: 1 };
    expect(effectLines(t, ["kim"])).toEqual([
      "Tu vi sau trận +5%",
      "Sinh lực +20",
      "Lên cấp dễ gặp thần thông hệ Thổ hơn",
    ]);
    expect(effectLines(t, ["tho"]).slice(0, 2)).toEqual(["Tu vi sau trận +6%", "Sinh lực +24"]);
  });
  it("chỉ đánh dấu con số đổi ở tầng sau", () => {
    expect(diffLine("Mỗi 40 con: hồi 5,6 máu", "Mỗi 40 con: hồi 6,2 máu")).toEqual([
      { text: "Mỗi " },
      { text: "40" },
      { text: " con: hồi " },
      { text: "5,6", to: "6,2" },
      { text: " máu" },
    ]);
  });
  it("gộp quyển đã học với bí tịch, đếm riêng bản trùng", () => {
    const player = {
      techniques: [{ techniqueId: "tin-hoa-quyet", quality: "linh", layer: 3, mastery: 0 }],
      stacks: [
        { code: "bi-tich-tin-hoa-quyet", quality: "pham", qty: 2 },
        { code: "bi-tich-tin-hoa-quyet", quality: "huyen", qty: 1 },
        { code: "bi-tich-kim-phong-kiem-quyet", quality: "pham", qty: 3 },
        { code: "bi-tich-kim-phong-kiem-quyet", quality: "linh", qty: 1 },
      ],
    } as unknown as Player;
    const { books, spare } = booksOf(player, []);
    expect(books.map((b) => [b.t.id, b.known, b.scroll, b.view.layer])).toEqual([
      ["kim-phong-kiem-quyet", false, "linh", 1],
      ["tin-hoa-quyet", true, "huyen", 3],
    ]);
    expect(spare).toBe(5);
  });
  it("thẻ lên cấp ghi rõ thần thông đến từ đâu", () => {
    const stats = {
      startSkills: [{ id: "canh-kim-kiem-khi", level: 1 }],
      extraSkills: ["thuy-tien"],
      poolSkills: ["liet-diem-phan-thien"],
      secrets: [{ kind: "passive" as const, passive: "kiem-tam", level: 1 }],
      favoredElement: "thuy" as const,
    };
    const from = (id: string) => skillOrigin(id, "that-tinh-kiem-tran", stats);
    expect(from("that-tinh-kiem-tran")).toBe("Chiêu tu sĩ");
    expect(from("canh-kim-kiem-khi")).toBe("Chiêu chính");
    expect(from("liet-diem-phan-thien")).toBe("Chiêu phụ");
    expect(from("kiem-tam")).toBe("Bí thuật");
    expect(from("thuy-tien")).toBe("Pháp bảo");
    expect(from("bang-lien")).toBe("Tâm pháp");
    expect(from("hoa-cau")).toBeNull();
  });
});
