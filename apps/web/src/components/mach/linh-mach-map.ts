import type { MachMap, Painter } from "./mach-map.ts";

/** Một cánh sen hay chiếc lá: hai cung từ gốc (bx, by) tới ngọn (tx, ty), phình ra `w` mỗi bên. */
function petal(
  p: Painter,
  [bx, by]: readonly [number, number],
  [tx, ty]: readonly [number, number],
  w: number,
  fill: string,
  edge: string,
) {
  const dx = tx - bx;
  const dy = ty - by;
  const l = Math.hypot(dx, dy);
  const nx = (-dy / l) * w;
  const ny = (dx / l) * w;
  const at = (t: number, side: 1 | -1) => `${bx + dx * t + nx * side} ${by + dy * t + ny * side}`;
  p.path(
    `M${bx} ${by}C${at(0.25, 1)} ${at(0.75, 1)} ${tx} ${ty}C${at(0.75, -1)} ${at(0.25, -1)} ${bx} ${by}Z`,
    fill,
    edge,
  );
}

/**
 * Sơ đồ Linh mạch, gốc ở (0, 0): sen vươn lên, rồng cuộn bên trái, khiên treo dưới trái, kiếm cắm
 * xuống vòng ngũ hành dưới phải. Đường nối chạy theo nét của hình.
 */
export const LINH_MACH_MAP: MachMap = {
  spots: {
    "linh-mach-goc": [0, 0, 76],
    // Hoa sen: cơ duyên
    "tu-linh-khi": [0, -92],
    "ngo-tinh-sau": [88, -126],
    "than-tuc": [0, -176, 54],
    "phuc-duyen": [-84, -218],
    "thien-menh": [-146, -290],
    "tu-bao": [-148, -376],
    "linh-dien": [-88, -446],
    "lam-moi": [28, -250],
    "cam-thuat": [0, -320],
    "dao-co": [-28, -388],
    "tien-thien": [6, -456],
    "duyen-dao": [0, -546, 68],
    "ngo-dao-tam": [96, -318],
    "thien-nhan": [148, -396, 56],
    // Rồng
    "long-khi": [-92, -62],
    "long-lan": [-176, -96],
    "long-trao": [-226, -28],
    "long-hanh": [-262, -112],
    "long-huyet": [-346, -122],
    "long-tuc": [-408, -184],
    "long-ngam": [-400, -274],
    "long-nha": [-494, -156],
    "long-chau": [-502, -262, 56],
    "long-dao": [-352, -424, 68],
    // Khiên: thủ
    "kim-than-ho": [-110, 44],
    "van-moc": [-190, 104, 54],
    "hoi-xuan": [-274, 134],
    "bat-diet": [-294, 216],
    "kim-cang-than": [-280, 298],
    "cuong-khi": [-242, 372],
    "huyet-hai": [-106, 134],
    "anh-bo": [-86, 216],
    "duoc-the": [-100, 298],
    "truong-sinh-the": [-138, 372],
    "ho-dao": [-190, 462, 68],
    // Kiếm và vòng ngũ hành: công
    "kim-phong": [110, 44],
    "sat-y": [190, 104, 54],
    "phong-mang": [186, 14],
    "huyet-sat": [264, 40],
    "tram-yeu": [304, 112],
    "ngung-tu": [156, 180],
    "truong-loi": [158, 258],
    "phan-quang": [224, 180],
    "quang-vuc": [222, 258],
    "kim-linh": [129, 379],
    "thuy-linh": [91, 494],
    "moc-linh": [190, 566],
    "hoa-linh": [289, 494],
    "tho-linh": [251, 379],
    "ngu-hanh-quy-nhat": [190, 462, 60],
    "sat-dao": [312, 606, 68],
  },
  bends: {
    "linh-mach-goc>long-khi": -8,
    "long-khi>long-lan": 8,
    "long-lan>long-hanh": -8,
    "long-hanh>long-huyet": 8,
    "long-huyet>long-tuc": 12,
    "long-tuc>long-ngam": 12,
    "long-lan>long-trao": -14,
    "long-tuc>long-nha": -14,
    "long-nha>long-chau": 14,
    "long-ngam>long-dao": [
      [-396, -330],
      [-350, -350],
    ],
    "long-chau>long-dao": [
      [-500, -350],
      [-450, -424],
    ],
    "tu-linh-khi>ngo-tinh-sau": 14,
    "than-tuc>phuc-duyen": 14,
    "phuc-duyen>thien-menh": 12,
    "thien-menh>tu-bao": 12,
    "tu-bao>linh-dien": 14,
    "linh-dien>duyen-dao": -18,
    "than-tuc>lam-moi": 12,
    "lam-moi>cam-thuat": 12,
    "cam-thuat>dao-co": -10,
    "dao-co>tien-thien": 12,
    "cam-thuat>ngo-dao-tam": 16,
    "ngo-dao-tam>thien-nhan": 14,
    "linh-mach-goc>kim-than-ho": 14,
    "kim-than-ho>van-moc": -12,
    "linh-mach-goc>kim-phong": -14,
    "kim-phong>sat-y": 12,
    "van-moc>hoi-xuan": 12,
    "van-moc>huyet-hai": -12,
    "hoi-xuan>bat-diet": 8,
    "bat-diet>kim-cang-than": 8,
    "kim-cang-than>cuong-khi": 8,
    "cuong-khi>ho-dao": 10,
    "huyet-hai>anh-bo": -8,
    "anh-bo>duoc-the": -8,
    "duoc-the>truong-sinh-the": -8,
    "truong-sinh-the>ho-dao": -10,
    "kim-phong>phong-mang": -14,
    "phong-mang>huyet-sat": -12,
    "huyet-sat>tram-yeu": -12,
    "truong-loi>thuy-linh": [
      [70, 300],
      [44, 420],
    ],
    "truong-loi>moc-linh": [
      [-10, 330],
      [20, 600],
    ],
    "quang-vuc>hoa-linh": [
      [310, 300],
      [336, 420],
    ],
    "truong-loi>quang-vuc": [
      [166, 330],
      [214, 330],
    ],
    "kim-linh>thuy-linh": -20,
    "thuy-linh>moc-linh": -20,
    "moc-linh>hoa-linh": -20,
    "hoa-linh>tho-linh": -20,
    "tho-linh>kim-linh": -20,
  },
  groups: [
    {
      name: "Hoa sen",
      sub: "Cơ duyên",
      color: "#e58fb8",
      nodes:
        "tu-linh-khi ngo-tinh-sau than-tuc phuc-duyen thien-menh tu-bao linh-dien lam-moi cam-thuat dao-co tien-thien duyen-dao ngo-dao-tam thien-nhan".split(
          " ",
        ),
    },
    {
      name: "Rồng",
      sub: "Tổng hợp",
      color: "#6fd0a0",
      nodes:
        "long-khi long-lan long-trao long-hanh long-huyet long-tuc long-ngam long-nha long-chau long-dao".split(
          " ",
        ),
    },
    {
      name: "Khiên",
      sub: "Thủ",
      color: "#6fb1e8",
      nodes:
        "kim-than-ho van-moc hoi-xuan bat-diet kim-cang-than cuong-khi huyet-hai anh-bo duoc-the truong-sinh-the ho-dao".split(
          " ",
        ),
    },
    {
      name: "Kiếm",
      sub: "Công",
      color: "#e8785f",
      nodes:
        "kim-phong sat-y phong-mang huyet-sat tram-yeu ngung-tu truong-loi phan-quang quang-vuc kim-linh thuy-linh moc-linh hoa-linh tho-linh ngu-hanh-quy-nhat sat-dao".split(
          " ",
        ),
    },
  ],
  art: (p) => {
    const leaf = "#271f33",
      vein = "#54395a";
    petal(p, [0, -160], [-232, -300], 56, "#211c2e", "#43314c");
    petal(p, [0, -160], [232, -300], 56, "#211c2e", "#43314c");
    petal(p, [0, -160], [-186, -470], 92, leaf, vein);
    petal(p, [0, -160], [186, -470], 92, leaf, vein);
    petal(p, [0, -160], [0, -606], 92, "#2e2339", "#66426a");
    petal(p, [0, -96], [142, -140], 34, "#1b2d2c", "#2f554b");
    p.path(
      "M-190 66L-330 104V240C-330 380 -262 470 -190 522C-118 470 -50 380 -50 240V104Z",
      "#1a2638",
      "#34506f",
    );
    p.path("M-190 176L-132 210V276L-190 310L-248 276V210Z", "#1f2e44", "#3a5878");
    p.path(
      "M-190 176V210M-132 210L-160 226M-132 276L-160 260M-190 310V276M-248 276L-220 260M-248 210L-220 226M-190 210L-160 226V260L-190 276L-220 260V226Z",
      null,
      "#3a5878",
    );
    p.path("M130 128H172L180 60H200L208 128H250V146H130Z", "#33241f", "#6b4436");
    p.path("M138 146H242V290L190 352L138 290Z", "#262a35", "#5b6273");
    p.path("M190 150V336", null, "#5b6273");
    p.circle(190, 462, 172, null, "#3c2c30");
    p.circle(190, 462, 150, "#1e1d29", "#5a3b38");
    p.circle(190, 462, 62, "#2a2028", "#5a3b38");
    p.circle(0, 0, 58, "#1d2636", "#3c4a66");
    // Rồng: đuôi ở gốc, đầu ngoảnh trái ngậm Long Châu
    p.body("M-50 -40C-90 -76 -140 -92 -190 -100", 22, "#1b322d", "#3b6a58");
    p.path("M-236 -90L-196 -40L-214 -8L-228 -22L-244 -6L-250 -46L-276 -84Z", "#1b322d", "#3b6a58");
    p.path("M-430 -190L-480 -190L-520 -160L-500 -134L-470 -130L-420 -150Z", "#1b322d", "#3b6a58");
    p.body(
      "M-190 -100C-250 -112 -300 -108 -346 -122C-420 -146 -432 -214 -400 -274C-372 -322 -352 -350 -346 -396",
      46,
      "#1b322d",
      "#3b6a58",
    );
    p.path(
      "M-318 -458C-290 -480 -276 -500 -270 -530M-336 -466C-322 -500 -318 -520 -326 -552",
      null,
      "#8a7a4c",
    );
    p.path(
      "M-300 -392C-292 -440 -320 -474 -364 -472C-400 -470 -420 -452 -458 -446L-470 -428L-440 -420L-462 -404C-430 -384 -390 -372 -346 -374Z",
      "#213d36",
      "#4c8a72",
    );
    p.path(
      "M-444 -446C-470 -470 -500 -470 -520 -450M-452 -404C-480 -390 -500 -392 -516 -376",
      null,
      "#4c8a72",
    );
  },
};
