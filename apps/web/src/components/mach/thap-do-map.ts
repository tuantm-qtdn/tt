import type { MachMap } from "./mach-map.ts";

/** Sơ đồ Tháp đồ, gốc ở (0, 0) dưới chân tháp: Thể bên trái, Sát trong lòng tháp, Vận bên phải. */
export const THAP_DO_MAP: MachMap = {
  spots: {
    "thap-goc": [0, 0, 76],
    "thap-ho-the": [-150, -64],
    "thap-dieu-tuc": [-216, -170],
    "thap-kim-than": [-122, -186],
    "thap-niet-ban": [-170, -300, 64],
    "thap-sat-khi": [0, -128],
    "thap-tran-boss": [-34, -240],
    "thap-van-chuyen": [44, -262],
    "thap-do-long": [0, -372, 64],
    "thap-tich-an": [150, -64],
    "thap-khai-cuc": [122, -186],
    "thap-hoan-menh": [134, -300],
    "thap-phi-thang": [216, -170],
    "thap-dang-van": [220, -290, 64],
  },
  bends: {
    "thap-goc>thap-ho-the": 14,
    "thap-goc>thap-tich-an": -14,
    "thap-ho-the>thap-dieu-tuc": 10,
    "thap-ho-the>thap-kim-than": -10,
    "thap-dieu-tuc>thap-niet-ban": 10,
    "thap-kim-than>thap-niet-ban": -10,
    "thap-tich-an>thap-khai-cuc": 10,
    "thap-tich-an>thap-phi-thang": -10,
  },
  groups: [
    {
      name: "Thể",
      sub: "Thủ",
      color: "#6fb1e8",
      nodes: ["thap-ho-the", "thap-dieu-tuc", "thap-kim-than", "thap-niet-ban"],
    },
    {
      name: "Sát",
      sub: "Công",
      color: "#e8785f",
      nodes: ["thap-goc", "thap-sat-khi", "thap-tran-boss", "thap-van-chuyen", "thap-do-long"],
    },
    {
      name: "Vận",
      sub: "Nhảy tầng, Tháp ấn",
      color: "#c79be8",
      nodes: ["thap-tich-an", "thap-khai-cuc", "thap-hoan-menh", "thap-phi-thang", "thap-dang-van"],
    },
  ],
  art: (p) => {
    // Bảo tháp bốn mái, càng lên càng hẹp.
    const wall = "#1f2434",
      edge = "#3f4a66",
      roof = "#33241f",
      eave = "#6b4436";
    p.path("M-250 34H250L270 62H-270Z", "#242836", edge);
    const tiers = [
      [34, -84, 210],
      [-114, -206, 170],
      [-236, -316, 130],
      [-346, -424, 90],
    ] as const;
    for (const [bottom, top, w] of tiers) {
      p.path(`M${-w} ${bottom}L${-w + 12} ${top}H${w - 12}L${w} ${bottom}Z`, wall, edge);
      p.path(
        `M${-w - 40} ${top + 6}C${-w} ${top} ${-w + 10} ${top - 14} ${-w + 22} ${top - 30}H${w - 22}C${w - 10} ${top - 14} ${w} ${top} ${w + 40} ${top + 6}L${w + 6} ${top + 14}H${-w - 6}Z`,
        roof,
        eave,
      );
    }
    p.path("M-40 -454C-16 -466 -8 -480 0 -520C8 -480 16 -466 40 -454Z", roof, eave);
    p.circle(0, -528, 9, "#5a4a2a", "#a98a48");
    p.circle(0, 0, 58, "#1d2636", "#3c4a66");
  },
};
