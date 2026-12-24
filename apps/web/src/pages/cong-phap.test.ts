import { describe, expect, it } from "vitest";
import { skillOrigin } from "../game/skill-origin.ts";
import { effectLines } from "./cong-phap-text.ts";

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
  it("thẻ lên cấp ghi rõ thần thông đến từ đâu", () => {
    const stats = {
      startSkills: [{ id: "canh-kim-kiem-khi", level: 1 }],
      poolSkills: ["liet-diem-phan-thien"],
      secrets: [{ kind: "passive" as const, passive: "kiem-tam", level: 1 }],
      favoredElement: "thuy" as const,
    };
    const from = (id: string) => skillOrigin(id, "ngu-kiem", stats);
    expect(from("ngu-kiem")).toBe("Chiêu tu sĩ");
    expect(from("canh-kim-kiem-khi")).toBe("Chủ tu");
    expect(from("liet-diem-phan-thien")).toBe("Phụ tu");
    expect(from("kiem-tam")).toBe("Bí thuật");
    expect(from("thuy-tien")).toBe("Tâm pháp");
    expect(from("hoa-cau")).toBeNull();
  });
});
