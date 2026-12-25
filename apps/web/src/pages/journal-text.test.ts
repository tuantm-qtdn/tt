import { describe, expect, it } from "vitest";
import { journalLine, journalRows } from "./journal-text.ts";

const e = (type: string, payload: unknown) => ({ id: 1, type, createdAt: "", payload });

describe("Nhật ký", () => {
  it("ghép thảo dược, luyện ra đan văn", () => {
    expect(
      journalLine(e("herb.fused", { code: "linh-chi", used: 6, quality: "linh", qty: 2 }))?.text,
    ).toBe("Ghép 6 Linh Chi thành 2 cây Linh phẩm.");
    const line = journalLine(
      e("alchemy.crafted", {
        req: { recipeId: "tu-khi-dan" },
        result: {
          succeeded: 4,
          failed: 1,
          pills: [
            { quality: "pham", qty: 3, pattern: false },
            { quality: "pham", qty: 1, pattern: true },
          ],
        },
      }),
    );
    expect(line).toEqual({
      text: "Luyện 5 lò Tụ Khí Đan: thành 4, có 1 viên đan văn.",
      tone: "gold",
    });
  });

  it("đột phá, kỷ lục, đồ hiếm", () => {
    expect(journalLine(e("cultivation.breakthrough", { realmAfter: 9 }))?.text).toBe(
      "Độ kiếp thành công, lên Trúc Cơ tầng 1!",
    );
    expect(journalLine(e("cultivation.dao_seed", { seedId: "sat-dan" }))?.text).toBe(
      "Ngưng tụ Đạo chủng Sát Đan.",
    );
    expect(
      journalLine(
        e("record.new", {
          zoneId: "thanh-van-son",
          mode: "thuong",
          characterId: "kiem-tu",
          firstClear: true,
        }),
      )?.text,
    ).toBe("Lần đầu phá đảo Thanh Vân Sơn (Lịch luyện) bằng Kiếm tu!");
    expect(
      journalLine(
        e("record.new", {
          zoneId: "thanh-van-son",
          mode: "vo-tan",
          characterId: "kiem-tu",
          firstClear: false,
          timeSec: 1500,
          previousSec: 1200,
        }),
      )?.text,
    ).toContain("sống lâu nhất 25:00 (trước 20:00)");
    const run = journalLine(
      e("run.finished", {
        status: "victory",
        rewards: { cultivationExp: 650, spiritStones: 1200 },
        items: [
          { templateId: "kiem-1", quality: "thien" },
          { templateId: "kiem-1", quality: "pham" },
        ],
        daoTam: [{ name: "Nhập môn" }],
        levelsGained: 0,
      }),
    );
    expect(run?.text).toBe("Thắng trận: tu vi +650, linh thạch +1.200.");
    expect(run?.detail).toMatch(/^Đồ hiếm: .+ \(Thiên phẩm\) · Đạo tâm: Nhập môn$/);
  });

  it("viết sự kiện nhận thưởng thành tựu", () => {
    const line = journalLine(
      e("achievement.claimed", {
        claimed: [
          { id: "do-long", from: 0, to: 2 },
          { id: "bach-thang", from: 0, to: 1 },
        ],
        reward: { "linh-thach": 1500, "tinh-thiet": 100 },
      }),
    );
    expect(line?.text).toBe("Nhận thưởng thành tựu: +1.500 linh thạch, +100 tinh thiết.");
    expect(line?.detail).toBe("Đồ Long II, Bách Chiến Bách Thắng I");
  });

  it("loại lạ hoặc dữ liệu thiếu không làm vỡ", () => {
    expect(journalLine(e("khong-biet", {}))).toBeNull();
    expect(journalLine(e("run.finished", null))?.text).toBe(
      "Kết thúc trận: tu vi +0, linh thạch +0.",
    );
  });

  it("mở rương: tên rương, giá và đồ hiếm", () => {
    const line = journalLine(
      e("shop.opened", {
        chestId: "duoc",
        times: 10,
        cost: 3000,
        items: [],
        stacks: [
          { code: "linh-chi", quality: "pham", qty: 9 },
          { code: "hoang-tinh", quality: "dia", qty: 1 },
        ],
      }),
    );
    expect(line?.text).toBe("Mở 10 rương dược, tốn 3.000 linh thạch.");
    expect(line?.detail).toBe("Đồ hiếm: Hoàng Tinh (Địa phẩm)");
  });
});

describe("các dòng Nhật ký", () => {
  it("nâng liền một nút Linh mạch chỉ hiện cấp cuối, nút khác thì tách dòng", () => {
    const up = (nodeId: string, to: number) => e("meta.upgraded", { nodeId, to });
    const rows = journalRows([
      up("kim-phong", 3),
      up("kim-phong", 2),
      up("linh-mach-goc", 1),
      e("herb.fused", { code: "linh-chi", used: 6, quality: "linh", qty: 2 }),
      up("kim-phong", 1),
      e("dev.grant", {}),
    ]);
    expect(rows.map((r) => r.line.text.match(/cấp \d+/)?.[0] ?? r.group)).toEqual([
      "cấp 3",
      "cấp 1",
      "vat-pham",
      "cấp 1",
    ]);
  });
});
