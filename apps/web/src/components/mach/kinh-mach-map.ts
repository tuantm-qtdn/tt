import { meridianVessels } from "@tt/shared";
import { mix } from "./draw.ts";
import type { MachGroup, MachMap, Painter, Spot } from "./mach-map.ts";
import { flipPath, parsePath, type Pt, splitEven } from "./path.ts";

/**
 * Hình kinh mạch của một tu sĩ. Sáu đường kinh viết kiểu SVG, huyệt rải đều dọc đường: A Thủ Thái Âm,
 * B Túc Dương Minh, C Đốc mạch, D Nhâm mạch, E và F là hai kỳ kinh. A đến D đi ra từ Đan Điền,
 * E và F đi ra từ huyệt ghi trong dữ liệu. B, D, F bỏ trống thì lật từ A, C, E.
 */
interface Form {
  readonly name: string;
  readonly danDien: Pt;
  readonly A: string;
  readonly B?: string;
  readonly C: string;
  readonly D?: string;
  readonly E: string;
  readonly F?: string;
  readonly thienMon: Pt;
  readonly diaHo: Pt;
  readonly neHoan: Pt;
  /** Hai đường cuối nối vào Nê Hoàn Cung. */
  readonly crownBends?: Partial<Record<"E" | "F", number | readonly [Pt, Pt]>>;
  readonly color: string;
  readonly art: (p: Painter, fill: string, edge: string) => void;
}

const FORMS: Readonly<Record<string, Form>> = {
  "kiem-tu": {
    name: "Phi kiếm",
    danDien: [0, 140],
    A: "L-60 80 L-60 -200",
    C: "C-70 178 -110 142 -186 150 C-214 230 -130 280 -66 306",
    E: "C-226 40 -224 -180 -92 -318",
    thienMon: [0, -258],
    diaHo: [0, 326],
    neHoan: [0, -346],
    color: "#a9b8d8",
    art: (p, fill, edge) => {
      p.path("M-60 110V-196L0 -276L60 -196V110Z", fill, edge);
      p.path("M0 110V-200", null, edge);
      p.path("M-196 118H196L170 172H-170Z", fill, edge);
      p.path("M-26 172H26V300H-26Z", fill, edge);
      p.circle(0, 322, 36, fill, edge);
    },
  },
  "hoa-phap-tu": {
    name: "Liệt hỏa",
    danDien: [0, 200],
    A: "C-120 226 -206 130 -168 20 C-150 -50 -90 -80 -110 -170 C-100 -190 -80 -230 -62 -262",
    C: "C-90 160 -112 70 -74 0 C-40 -50 -50 -90 -40 -130",
    E: "C-220 210 -200 320 -66 312",
    thienMon: [0, -322],
    diaHo: [0, -178],
    neHoan: [0, 330],
    color: "#e8785f",
    art: (p, fill, edge) => {
      p.path(
        "M0 236C-150 240 -224 130 -188 10C-170 -60 -112 -80 -132 -180C-90 -170 -76 -130 -70 -110C-70 -200 -50 -290 0 -350C50 -290 70 -200 70 -110C76 -130 90 -170 132 -180C112 -80 170 -60 188 10C224 130 150 240 0 236Z",
        fill,
        edge,
      );
      p.path(
        "M0 210C-90 190 -110 80 -66 10C-40 -40 -40 -120 0 -200C40 -120 40 -40 66 10C110 80 90 190 0 210Z",
        "#3d2723",
        edge,
      );
      p.path("M-150 290H150L110 356H-110Z", "#2a2523", edge);
    },
  },
  "the-tu": {
    name: "Kim chung",
    danDien: [0, -190],
    A: "C-110 -190 -130 -110 -138 10 C-146 100 -164 150 -194 200",
    C: "C-34 -110 -80 -90 -78 20 L-60 116",
    E: "C-214 -200 -220 -330 -66 -336",
    thienMon: [0, 232],
    diaHo: [0, 142],
    neHoan: [0, -340],
    color: "#f3c969",
    art: (p, fill, edge) => {
      p.path("M-60 -204C-60 -330 60 -330 60 -204", null, edge);
      p.path(
        "M0 -222C-130 -222 -156 -110 -162 10C-168 110 -190 160 -226 214V240H226V214C190 160 168 110 162 10C156 -110 130 -222 0 -222Z",
        fill,
        edge,
      );
      p.path("M-160 -20H160M-164 40H164M-200 180H200", null, edge);
      p.circle(0, 270, 26, fill, edge);
    },
  },
  "loi-tu": {
    name: "Thiên lôi",
    danDien: [6, -10],
    A: "L-92 -56 L16 -300",
    B: "L84 -72 L160 -300",
    C: "L-58 52 L-26 112 L-84 236",
    D: "L112 40 L14 236",
    E: "L-196 0 L-134 84 L-208 226",
    F: "L200 60 L146 130 L210 250",
    thienMon: [84, -336],
    diaHo: [-40, 296],
    neHoan: [84, 352],
    color: "#c79bf2",
    crownBends: {
      E: [
        [-190, 370],
        [-50, 400],
      ],
    },
    art: (p, fill, edge) => {
      p.path("M10 -340H190L96 -92H180L-90 372L-30 60H-140Z", fill, edge);
    },
  },
  "phu-tu": {
    name: "Linh phù",
    danDien: [0, -296],
    A: "L-140 -296 L-140 290 L-70 306",
    C: "L-66 -232 L-66 -50 L-48 6",
    E: "L-78 62 L-72 180 L-56 238",
    thienMon: [0, 318],
    diaHo: [0, 48],
    neHoan: [0, 214],
    color: "#f3c969",
    art: (p, fill, edge) => {
      p.path("M-176 -340H176V352H-176Z", fill, edge);
      p.path("M-160 -324H160V336H-160Z", null, edge);
      p.path(
        "M-36 -190H36M-36 -150H36M0 -210V-40M-36 -100L36 -70M-30 110H30M0 90V160",
        null,
        "#a8493a",
      );
    },
  },
  "tran-tu": {
    name: "Bát quái trận",
    danDien: [0, 40],
    A: "L-88 -44 L-196 -50 L-162 -140 L-76 -178",
    C: "L-88 124 L-196 130 L-162 220 L-76 258",
    E: "C-222 -190 -196 -320 -64 -318",
    thienMon: [0, -192],
    diaHo: [0, 272],
    neHoan: [0, -326],
    color: "#7dd3fc",
    art: (p, fill, edge) => {
      p.circle(0, 40, 232, null, edge);
      const ring = (r: number) =>
        "M" +
        [...Array(8)]
          .map((_, i) => {
            const a = ((i + 0.5) * Math.PI) / 4;
            return `${Math.cos(a) * r} ${40 + Math.sin(a) * r}`;
          })
          .join("L") +
        "Z";
      p.path(ring(222), fill, edge);
      p.path(ring(112), "#1c2a40", edge);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          c = Math.cos(a),
          s = Math.sin(a);
        for (const [k, r] of [140, 152, 164].entries()) {
          const q = (t: number) => `${c * r - s * t} ${40 + s * r + c * t}`;
          p.path(
            (i + k) % 2 ? `M${q(-26)}L${q(26)}` : `M${q(-26)}L${q(-6)}M${q(6)}L${q(26)}`,
            null,
            "#7f97bf",
          );
        }
      }
    },
  },
  "dan-tu": {
    name: "Hồ lô",
    danDien: [0, 296],
    A: "C-130 296 -196 210 -184 110 C-174 20 -110 0 -66 -44",
    C: "C-30 216 -124 226 -120 136 C-114 60 -64 44 -58 112",
    E: "C-150 -90 -160 -240 -58 -266",
    thienMon: [0, -44],
    diaHo: [0, 136],
    neHoan: [0, -318],
    color: "#7fd18b",
    art: (p, fill, edge) => {
      p.path("M-30 -350H30V-300H-30Z", "#4a3322", edge);
      p.path(
        "M0 -306C-90 -306 -136 -240 -132 -170C-128 -110 -96 -80 -70 -48C-140 -10 -212 30 -212 130C-212 250 -120 330 0 330C120 330 212 250 212 130C212 30 140 -10 70 -48C96 -80 128 -110 132 -170C136 -240 90 -306 0 -306Z",
        fill,
        edge,
      );
      p.path("M-70 -48C-30 -30 30 -30 70 -48", null, "#c8402f");
    },
  },
  "ngu-thu-su": {
    name: "Hổ vương",
    danDien: [0, 220],
    A: "C-90 226 -150 170 -178 90 C-206 0 -190 -90 -186 -280 L-86 -190",
    C: "C-44 180 -46 120 -46 90 C-60 60 -140 70 -128 0 C-120 -50 -80 -50 -56 -24",
    E: "C-226 190 -210 320 -66 322",
    thienMon: [0, -178],
    diaHo: [0, -50],
    neHoan: [0, 330],
    color: "#e0a45a",
    art: (p, fill, edge) => {
      p.path(
        "M0 262C-110 262 -170 190 -204 90C-226 0 -214 -90 -206 -320L-84 -214C-40 -226 40 -226 84 -214L206 -320C214 -90 226 0 204 90C170 190 110 262 0 262Z",
        fill,
        edge,
      );
      p.path(
        "M0 -140V-96M-34 -146L-24 -106M34 -146L24 -106M-206 -20L-164 -8M206 -20L164 -8M-206 30L-166 32M206 30L166 32",
        null,
        "#8a6238",
      );
      p.path("M-28 100H28L0 134Z", "#5a3a30", edge);
      p.path("M-100 -6L-66 8L-100 22ZM100 -6L66 8L100 22Z", "#f3c969");
      p.path("M-120 270C-90 360 90 360 120 270", null, edge);
    },
  },
  "ma-tu": {
    name: "Ma đầu",
    danDien: [0, 256],
    A: "L-84 236 L-96 146 C-196 110 -190 -70 -110 -130",
    C: "L-30 170 L-34 100 C-150 120 -150 -20 -90 -30 C-60 -34 -50 -10 -52 10",
    E: "C-226 -50 -236 -240 -120 -330",
    thienMon: [0, -150],
    diaHo: [0, -30],
    neHoan: [0, -264],
    color: "#d65a5a",
    crownBends: { E: 20, F: -20 },
    art: (p, fill, edge) => {
      p.path(
        "M-150 -60C-240 -120 -250 -260 -126 -362C-150 -260 -130 -200 -84 -150Z",
        "#33232a",
        edge,
      );
      p.path("M150 -60C240 -120 250 -260 126 -362C150 -260 130 -200 84 -150Z", "#33232a", edge);
      p.path(
        "M-120 164C-220 120 -210 -90 -114 -156C-50 -196 50 -196 114 -156C210 -90 220 120 120 164L108 262C60 300 -60 300 -108 262Z",
        fill,
        edge,
      );
      p.circle(-90, 34, 40, "#14101a", edge);
      p.circle(90, 34, 40, "#14101a", edge);
      p.circle(-90, 34, 10, "#d6402f");
      p.circle(90, 34, 10, "#d6402f");
      p.path("M0 60L-18 100H18Z", "#14101a", edge);
      p.path("M-60 200V250M-30 214V270M30 214V270M60 200V250", null, edge);
    },
  },
  "thuy-tu": {
    name: "Thủy tích",
    danDien: [0, 120],
    A: "C-80 130 -110 60 -96 0 C-86 -60 -60 -130 -60 -220",
    C: "C-60 200 -150 200 -186 130 C-214 190 -160 270 -66 292",
    E: "C-190 -170 -190 -320 -66 -340",
    thienMon: [0, -262],
    diaHo: [0, 306],
    neHoan: [0, -352],
    color: "#5ab4e0",
    art: (p, fill, edge) => {
      p.path(
        "M0 -330C-30 -220 -214 -40 -214 120C-214 250 -110 336 0 336C110 336 214 250 214 120C214 -40 30 -220 0 -330Z",
        fill,
        edge,
      );
      p.path("M-150 130C-150 210 -100 262 -40 276", null, edge);
      p.path("M-40 20C-10 -10 40 0 44 40C46 72 10 84 -6 62", null, edge);
    },
  },
  "bang-tu": {
    name: "Tuyết hoa",
    danDien: [0, 0],
    A: "L-34 -70 L-40 -250 L-100 -300",
    C: "L-150 -86 L-214 -60 L-190 110",
    E: "L-214 -190",
    thienMon: [0, -320],
    diaHo: [0, 190],
    neHoan: [0, 330],
    color: "#a8d8f8",
    art: (p, fill, edge) => {
      p.circle(0, 0, 300, null, edge);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const q = (r: number, t: number) =>
          `${Math.sin(a) * r + Math.cos(a) * t} ${-Math.cos(a) * r + Math.sin(a) * t}`;
        p.path(
          `M${q(60, -20)}L${q(250, -14)}L${q(290, 0)}L${q(250, 14)}L${q(60, 20)}Z`,
          fill,
          edge,
        );
        p.path(
          `M${q(140, 0)}L${q(190, -56)}M${q(140, 0)}L${q(190, 56)}M${q(200, 0)}L${q(240, -44)}M${q(200, 0)}L${q(240, 44)}`,
          null,
          edge,
        );
      }
      p.circle(0, 0, 66, fill, edge);
    },
  },
  "hon-don-tu": {
    name: "Hỗn độn",
    danDien: [0, 0],
    A: "C-70 -20 -120 -90 -70 -160 C-40 -200 -40 -240 -50 -280",
    C: "C-60 70 -160 60 -200 -20 C-226 40 -214 120 -170 170",
    E: "C-190 -250 -230 -180 -226 -110",
    thienMon: [0, -330],
    diaHo: [0, 180],
    neHoan: [0, 320],
    color: "#e07ad6",
    art: (p, fill, edge) => {
      p.circle(0, 0, 300, fill, edge);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const q = (r: number, t: number) => `${Math.cos(a + t) * r} ${Math.sin(a + t) * r}`;
        p.path(`M${q(60, 0)}C${q(150, 0.1)} ${q(230, 0.5)} ${q(290, 1.2)}`, null, edge);
      }
      p.circle(0, 0, 60, fill, edge);
    },
  },
};

/** Người ngồi thiền: các đường không theo nét đều nên ghi thẳng vị trí huyệt. Cũng là hình mặc định. */
const SEATED = {
  name: "Thiền tọa",
  spots: {
    "dan-dien": [0, 0, 70],
    "truong-cuong": [0, -78],
    "yeu-du": [0, -140],
    "menh-mon": [0, -202],
    "chi-duong": [0, -264],
    "dai-chuy": [0, -328],
    "bach-hoi": [0, -408, 52],
    "trung-phu": [-64, -84],
    "van-mon": [-68, -158],
    "thien-phu": [-130, -186],
    "hiep-bach": [-164, -122],
    "xich-trach": [-180, -48],
    "thai-uyen": [-146, 22, 52],
    "hoi-am": [74, -28],
    "khuc-cot": [146, 22],
    "quan-nguyen": [180, -48],
    "khi-hai": [164, -122],
    "than-khuyet": [130, -186],
    "dan-trung": [68, -158, 52],
    "thua-khap": [48, 74],
    "dia-thuong": [118, 88],
    "giap-xa": [186, 118],
    "ha-quan": [116, 156],
    "dau-duy": [38, 166],
    "tuc-tam-ly": [-42, 160, 52],
    "thien-mon": [-150, 118, 62],
    "dia-ho": [104, -326, 62],
  } as Readonly<Record<string, Spot>>,
  bends: {
    "dan-dien>trung-phu": 14,
    "trung-phu>van-mon": 10,
    "van-mon>thien-phu": 14,
    "thien-phu>hiep-bach": -8,
    "hiep-bach>xich-trach": -8,
    "xich-trach>thai-uyen": -14,
    "thai-uyen>thien-mon": -14,
    "dan-dien>hoi-am": -10,
    "hoi-am>khuc-cot": -12,
    "khuc-cot>quan-nguyen": -12,
    "quan-nguyen>khi-hai": -8,
    "khi-hai>than-khuyet": -8,
    "than-khuyet>dan-trung": -14,
    "dan-trung>dia-ho": [
      [60, -230],
      [120, -250],
    ],
    "dan-dien>thua-khap": -10,
    "thua-khap>dia-thuong": 8,
    "dia-thuong>giap-xa": 10,
    "giap-xa>ha-quan": 22,
    "ha-quan>dau-duy": 6,
    "dau-duy>tuc-tam-ly": 8,
    "tuc-tam-ly>thien-mon": 18,
    "bach-hoi>dia-ho": 22,
  } as MachMap["bends"],
  E: "C-226 -220 -196 -430 -62 -474",
  neHoan: [0, -486] as Pt,
  art(p: Painter) {
    p.path(
      "M-150 196C-250 190 -262 150 -270 120C-220 130 -190 150 -170 190M150 196C250 190 262 150 270 120C220 130 190 150 170 190",
      "#2e2339",
      "#66426a",
    );

    p.circle(0, -150, 268, null, "#26324a");
    p.circle(0, -150, 256, "#182131", "#26324a");
    const fill = "#222e44",
      edge = "#435778";
    p.path(
      "M0 92C-90 70 -190 70 -226 118C-236 170 -170 196 -90 196H90C170 196 236 170 226 118C190 70 90 70 0 92Z",
      fill,
      edge,
    );
    p.path(
      "M-34 -262V-226C-90 -218 -160 -222 -172 -170C-196 -120 -214 -70 -212 -30C-206 20 -176 52 -128 52C-104 50 -104 14 -124 4C-146 -10 -142 -50 -128 -96L-104 -120C-96 -60 -104 20 -110 92H110C104 20 96 -60 104 -120L128 -96C142 -50 146 -10 124 4C104 14 104 50 128 52C176 52 206 20 212 -30C214 -70 196 -120 172 -170C160 -222 90 -218 34 -226V-262Z",
      fill,
      edge,
    );
    p.circle(0, -414, 26, fill, edge);
    p.path(
      "M0 -396C44 -396 62 -366 60 -330C56 -286 30 -256 0 -256C-30 -256 -56 -286 -60 -330C-62 -366 -44 -396 0 -396Z",
      fill,
      edge,
    );
    p.circle(0, 0, 48, "#2c3a30", "#5d7a58");
    p.path("M-200 200C-120 260 120 260 200 200", "#2e2339", "#66426a");
  },
};

const COLORS = ["#7fd18b", "#e8785f", "#c79bf2", "#6fb1e8", "#f0a6c8", "#5fd3d0"];
const SMALL = 44;

/** Tên hình của tu sĩ, ví dụ "Phi kiếm". */
export const kinhMachName = (characterId: string): string => (FORMS[characterId] ?? SEATED).name;

export function kinhMachMap(characterId: string): MachMap {
  const vessels = meridianVessels(characterId);
  const form = FORMS[characterId];
  const spots: Record<string, Spot> = form
    ? {
        "dan-dien": [...form.danDien, 68],
        "thien-mon": [...form.thienMon, 60],
        "dia-ho": [...form.diaHo, 60],
      }
    : { ...SEATED.spots };
  const lines: Record<string, readonly Pt[]> = {};
  const paths = form
    ? [
        form.A,
        form.B ?? flipPath(form.A),
        form.C,
        form.D ?? flipPath(form.C),
        form.E,
        form.F ?? flipPath(form.E),
      ]
    : [null, null, null, null, SEATED.E, flipPath(SEATED.E)];
  vessels.forEach((v, i) => {
    const d = paths[i];
    const start = spots[v.from];
    if (!d || !start) return;
    let prev = v.from;
    splitEven(parsePath([start[0], start[1]], d), v.nodes.length).forEach((part, k) => {
      const id = v.nodes[k];
      const end = part.at(-1);
      if (!id || !end) return;
      spots[id] = [end[0], end[1], k === v.nodes.length - 1 ? 50 : SMALL];
      lines[`${prev}>${id}`] = part;
      prev = id;
    });
  });
  spots["ne-hoan-cung"] = [...(form ?? SEATED).neHoan, 60];
  const [e, f] = vessels.slice(4).map((v) => `${v.nodes.at(-1)}>ne-hoan-cung`);
  return {
    spots,
    lines,
    bends: {
      ...(form ? {} : SEATED.bends),
      ...(e ? { [e]: form?.crownBends?.E ?? -8 } : {}),
      ...(f ? { [f]: form?.crownBends?.F ?? 8 } : {}),
    },
    groups: vessels.map((v, i): MachGroup => ({
      name: v.name,
      color: COLORS[i] ?? "#f3c969",
      nodes: v.nodes,
    })),
    art: form
      ? (p) => form.art(p, mix("#1a2130", form.color, 0.1), mix("#1a2130", form.color, 0.36))
      : SEATED.art,
  };
}
