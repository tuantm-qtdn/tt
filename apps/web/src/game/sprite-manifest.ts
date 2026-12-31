import type { AmbienceKind } from "./ambience.ts";
import { ZONE_GROUNDS, ZONE_SPRITES } from "./zone-sprites.ts";

/**
 * Bảng hình của màn trận. `pnpm bake:sprites` đọc bảng này, ghép các lớp trong `apps/web/art/`
 * thành một atlas ở `apps/web/public/sprites/`. Thêm hoặc đổi hình thì sửa ở đây rồi bake lại.
 */

/** Đổi màu: đặt lại sắc độ (0 đến 360) và độ đậm (0 đến 1), nhân độ sáng. */
export interface Recolor {
  readonly hue: number;
  readonly saturation: number;
  readonly light?: number;
}

export interface SpriteEntry {
  readonly key: string;
  readonly name: string;
  /** File PNG trong `apps/web/art/`, chồng từ dưới lên. */
  readonly layers?: readonly string[];
  /** Hình tự vẽ bằng lưới ký tự, mỗi ký tự một pixel, "." là trong suốt. */
  readonly draw?: { readonly rows: readonly string[]; readonly palette: Record<string, string> };
  readonly recolor?: Recolor;
  /** Viền 1 pixel để tinh anh, boss và vật phẩm nổi khỏi nền tối. */
  readonly outline?: string;
  /** Bội số nguyên khi vẽ trong trận. */
  readonly scale?: 1 | 2 | 3;
  /** Vật cản trong trận: hình tròn bán kính `radius`, tâm lệch xuống `dy` pixel. */
  readonly solid?: { readonly radius: number; readonly dy: number };
  /** Đạn xoay theo hướng bay; giá trị là góc (độ) của hình gốc so với hướng sang phải. */
  readonly facing?: number;
}

const DOLL = "dcss/player";
/** Lớp tự vẽ, cùng cách chia thư mục với DOLL. */
const OWN_DOLL = "tu-ve/player";
const MON = "dcss/mon";
const TREE = "dcss/dngn/trees";
const COLUMN = "dcss/dngn/statues/crumbled_column";

const TREE_SOLID = { radius: 24, dy: 0 };
const COLUMN_SOLID = { radius: 10, dy: 4 };

export const SPRITES: readonly SpriteEntry[] = [
  // Tu sĩ: khóa là "tu-" + mã trong shared/data/characters.
  {
    key: "tu-kiem-tu",
    name: "Kiếm tu",
    layers: [
      `${DOLL}/cloak/white.png`,
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_white_blue.png`,
      `${DOLL}/hair/elf_black.png`,
      `${DOLL}/hand1/long_sword_slant.png`,
    ],
  },
  {
    key: "tu-hoa-phap-tu",
    name: "Hỏa pháp tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_red_gold.png`,
      `${DOLL}/hair/arwen.png`,
      `${DOLL}/hand1/misc/fire_red.png`,
    ],
  },
  {
    key: "tu-the-tu",
    name: "Thể tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/legs/pants_black.png`,
      `${DOLL}/body/karate.png`,
      `${DOLL}/hair/boromir.png`,
      `${DOLL}/head/band_red.png`,
    ],
  },
  {
    key: "tu-loi-tu",
    name: "Lôi tu",
    layers: [
      `${DOLL}/cloak/magenta.png`,
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_purple.png`,
      `${DOLL}/hair/elf_black.png`,
      `${DOLL}/hand2/misc/spark.png`,
    ],
  },
  {
    key: "tu-phu-tu",
    name: "Phù tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_yellow.png`,
      `${DOLL}/head/hat_black.png`,
      `${DOLL}/hand2/misc/book_yellow.png`,
    ],
  },
  {
    key: "tu-tran-tu",
    name: "Trận tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_brown.png`,
      `${DOLL}/hair/arwen.png`,
      `${DOLL}/head/straw.png`,
      `${DOLL}/hand1/misc/disc.png`,
    ],
  },
  {
    key: "tu-dan-tu",
    name: "Đan tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_green_gold.png`,
      `${DOLL}/hair/elf_black.png`,
      `${DOLL}/hand1/misc/bottle.png`,
    ],
  },
  {
    key: "tu-ngu-thu-su",
    name: "Ngự thú sư",
    layers: [
      `${DOLL}/cloak/ratskin.png`,
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/animal_skin.png`,
      `${DOLL}/hair/aragorn.png`,
      `${DOLL}/hand1/spear.png`,
    ],
  },
  {
    key: "tu-phat-tu",
    name: "Phật tu",
    layers: [
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_red_gold.png`,
      `${DOLL}/hand1/quarterstaff.png`,
    ],
  },
  {
    key: "tu-ma-tu",
    name: "Ma tu",
    layers: [
      `${DOLL}/cloak/black.png`,
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_black_red.png`,
      `${DOLL}/head/hood_black2.png`,
      `${DOLL}/hand1/scythe.png`,
    ],
  },
  {
    key: "tu-thuy-tu",
    name: "Thủy tu",
    layers: [
      `${OWN_DOLL}/cloak/thuy-tu.png`,
      `${DOLL}/base/human_m.png`,
      `${OWN_DOLL}/body/thuy-tu.png`,
      `${OWN_DOLL}/hair/thuy-tu.png`,
      `${OWN_DOLL}/hand1/thuy-tu.png`,
    ],
  },
  {
    key: "tu-bang-tu",
    name: "Băng tu",
    layers: [
      `${OWN_DOLL}/cloak/bang-tu.png`,
      `${DOLL}/base/human_m.png`,
      `${OWN_DOLL}/body/bang-tu.png`,
      `${OWN_DOLL}/hair/bang-tu.png`,
      `${OWN_DOLL}/hand1/bang-tu.png`,
    ],
  },
  {
    key: "tu-hon-don-tu",
    name: "Hỗn Độn tu",
    layers: [
      `${OWN_DOLL}/cloak/hon-don-tu.png`,
      `${DOLL}/base/human_m.png`,
      `${OWN_DOLL}/body/hon-don-tu.png`,
      `${OWN_DOLL}/hair/hon-don-tu.png`,
      `${OWN_DOLL}/hand1/hon-don-tu.png`,
    ],
  },

  // Yêu thú: khóa trùng mã trong shared/data/monsters.
  { key: "moc-yeu", name: "Mộc yêu", layers: [`${MON}/fungi_plants/vine_stalker.png`] },
  { key: "doc-nhen", name: "Độc nhện", layers: [`${MON}/animals/spider.png`] },
  { key: "dang-xa", name: "Đằng xà", layers: [`${MON}/animals/adder.png`] },
  { key: "thanh-lang", name: "Thanh lang", layers: [`${MON}/animals/wolf.png`] },
  { key: "son-tinh", name: "Sơn tinh", layers: [`${MON}/stone_giant.png`] },
  {
    key: "lang-vuong",
    name: "Thanh Lang Vương",
    layers: [`${MON}/animals/wolf.png`],
    recolor: { hue: 205, saturation: 0.45, light: 0.95 },
    outline: "#60a5fa",
    scale: 2,
  },
  {
    key: "thu-linh",
    name: "Thụ linh ngàn năm",
    layers: [`${MON}/fungi_plants/treant.png`],
    recolor: { hue: 28, saturation: 0.6, light: 1.1 },
    outline: "#f3d98b",
    scale: 2,
  },
  {
    key: "thanh-van-lao-thu",
    name: "Thanh Vân Lão Thụ",
    layers: [`${MON}/fungi_plants/treant.png`],
    outline: "#c084fc",
    scale: 3,
  },

  // Linh thú
  {
    key: "linh-thu-trieu-linh-ho",
    name: "Linh hồ",
    layers: [`${MON}/animals/jackal.png`],
    recolor: { hue: 165, saturation: 0.55, light: 1.5 },
    outline: "#4fd1a1",
  },
  {
    key: "linh-thu-trieu-thanh-loan",
    name: "Thanh Loan",
    layers: ["tu-ve/thanh-loan.png"],
    outline: "#4fd1a1",
  },
  {
    key: "linh-thu-linh-xa",
    name: "Linh Xà",
    layers: ["dcss-sua/linh-xa.png"],
    outline: "#8fe04a",
  },
  {
    key: "linh-thu-bach-cot",
    name: "Bạch Cốt Linh",
    layers: ["dcss-sua/bach-cot.png"],
    outline: "#b060ff",
  },
  {
    key: "linh-thu-dich-thu",
    name: "Lục Dịch Thú",
    layers: ["dcss-sua/dich-thu.png"],
    outline: "#4fe07a",
  },
  {
    key: "linh-thu-thiem-thu",
    name: "Bích Thiềm",
    layers: ["dcss-sua/thiem-thu.png"],
    outline: "#4fd1a1",
  },
  {
    key: "linh-thu-thuy-mau",
    name: "Huyễn Thủy Mẫu",
    layers: ["dcss-sua/thuy-mau.png"],
    outline: "#6cc4ff",
  },
  {
    key: "linh-thu-hoa-buc",
    name: "Hỏa Bức",
    layers: ["dcss-sua/hoa-buc.png"],
    outline: "#ff8a30",
  },
  {
    key: "linh-thu-dan-hon",
    name: "Quỷ sai dẫn hồn",
    layers: ["dcss-sua/dan-hon.png"],
    outline: "#3f7f9c",
  },
  {
    key: "linh-thu-ta-nhan",
    name: "Tà Nhãn",
    layers: ["dcss-sua/ta-nhan.png"],
    outline: "#ff70e0",
  },

  // Linh sủng mang theo từ ngoài: viền màu hệ để phân biệt với yêu thú.
  {
    key: "pet-thanh-linh-ho",
    name: "Thanh Linh Hồ",
    layers: [`${MON}/animals/jackal.png`],
    recolor: { hue: 145, saturation: 0.6, light: 1.7 },
    outline: "#7cc048",
  },
  {
    key: "pet-xich-viem-phuong",
    name: "Xích Viêm Phượng",
    layers: [`${MON}/phoenix.png`],
    outline: "#f2701f",
  },
  {
    key: "pet-huyen-thuy-xa",
    name: "Huyền Thủy Xà",
    layers: [`${MON}/animals/water_moccasin.png`],
    recolor: { hue: 200, saturation: 0.7, light: 1.6 },
    outline: "#58b4ec",
  },
  {
    key: "pet-kim-loi-thu",
    name: "Kim Lôi Thú",
    layers: [`${MON}/animals/raiju.png`],
    recolor: { hue: 46, saturation: 0.85, light: 1.2 },
    outline: "#f3d98b",
  },
  {
    key: "pet-thach-giap-trung",
    name: "Thạch Giáp Trùng",
    layers: [`${MON}/animals/boulder_beetle.png`],
    outline: "#b88a52",
  },
  {
    key: "pet-bach-trach",
    name: "Bạch Trạch",
    layers: [`${MON}/sphinx.png`],
    recolor: { hue: 215, saturation: 0.25, light: 2 },
    outline: "#ffffff",
  },
  {
    key: "pet-huyen-quy",
    name: "Huyền Quy",
    layers: ["dcss-sua/huyen-quy.png"],
    outline: "#4fb8c8",
  },
  {
    key: "pet-nguyet-tho",
    name: "Nguyệt Thố",
    layers: ["dcss-sua/nguyet-tho.png"],
    outline: "#a8c8ff",
  },
  {
    key: "pet-hoa-ky-lan",
    name: "Hỏa Kỳ Lân",
    layers: ["dcss-sua/hoa-ky-lan.png"],
    outline: "#c8501c",
  },
  {
    key: "pet-ty-huu",
    name: "Tỳ Hưu",
    layers: ["dcss-sua/ty-huu.png"],
    outline: "#a87a28",
  },
  {
    key: "trung-linh-thu",
    name: "Trứng linh thú",
    layers: ["tu-ve/vat-pham/trung-linh-thu.png"],
    outline: "#4fd1a1",
  },

  {
    key: "linh-thu-cuu-vi-thien-ho",
    name: "Cửu Vĩ Hồ",
    layers: ["tu-ve/cuu-vi-ho.png"],
  },

  // Đạn thần thông
  { key: "proj-sword", name: "Phi kiếm", layers: ["tu-ve/phi-kiem.png"], facing: 0 },
  { key: "proj-water", name: "Thủy tiễn", layers: ["dcss/effect/icicle2.png"], facing: 0 },
  { key: "proj-fire", name: "Cầu lửa", layers: ["dcss/effect/flame0.png"] },
  { key: "proj-orb", name: "Thạch cầu", layers: ["dcss/effect/stone0.png"] },
  {
    key: "proj-talisman",
    name: "Phù",
    draw: {
      palette: { k: "#1a1208", a: "#d9b35c", b: "#f3d98b", r: "#b3261e" },
      rows: [
        "kkkkkkkkk",
        "kbbbbbbak",
        "kbbrrrbak",
        "kbbbrbbak",
        "kbrrrrrak",
        "kbbbrbbak",
        "kbbrbrbak",
        "kbrbbbrak",
        "kbbrrrbak",
        "kbbbrbbak",
        "kbbbrbbak",
        "kaaaaaaak",
        "kkkkkkkkk",
      ],
    },
  },
  {
    key: "proj-pill",
    name: "Độc đan",
    draw: {
      palette: { k: "#0d1a0c", a: "#2c5a28", b: "#5e9e3a", c: "#d6f59a" },
      rows: [
        "..kkkk..",
        ".kbbbbk.",
        "kbccbbbk",
        "kbcbbbak",
        "kbbbbbak",
        "kbbbbaak",
        ".kaaaak.",
        "..kkkk..",
      ],
    },
  },
  {
    key: "proj-leaf",
    name: "Phi diệp",
    draw: {
      palette: { k: "#0d1a0c", a: "#357530", b: "#7cc048", c: "#c8f08a" },
      rows: [
        ".......kkk",
        ".....kkbbk",
        "...kkbbcbk",
        "..kbbbcbk.",
        ".kbbbcbbk.",
        ".kbbcbak..",
        ".kbcbaak..",
        ".kcaakk...",
        "kckkk.....",
        "kk........",
      ],
    },
  },

  // Trên mặt đất
  {
    key: "gem",
    name: "Linh khí",
    draw: {
      palette: { k: "#0b2030", a: "#2f7fb0", b: "#7dd3fc", c: "#e0f2fe" },
      rows: [
        "...k...",
        "..kbk..",
        ".kbcbk.",
        "kbccbak",
        "kbcbaak",
        ".kbaak.",
        "..kak..",
        "...k...",
      ],
    },
  },
  {
    key: "item-heal",
    name: "Hồi huyết đan",
    layers: ["tu-ve/hoi-huyet-dan.png"],
    outline: "#f87171",
  },
  {
    key: "item-magnet",
    name: "Tụ linh châu",
    layers: ["tu-ve/tu-linh-chau.png"],
    outline: "#7dd3fc",
  },
  {
    key: "item-bomb",
    name: "Bạo phá châu",
    layers: ["tu-ve/bao-pha-chau.png"],
    outline: "#fb923c",
  },
  {
    key: "item-chest",
    name: "Rương",
    layers: ["tu-ve/ruong.png"],
    outline: "#f3d98b",
  },
  {
    key: "item-boss-chest",
    name: "Rương boss",
    layers: ["tu-ve/ruong-boss.png"],
    outline: "#facc15",
    scale: 2,
  },
  {
    key: "shrine",
    name: "Linh đàn",
    layers: ["dcss/dngn/altars/generic.png"],
    outline: "#4fd1a1",
  },
  {
    key: "fortune-merchant",
    name: "Thương nhân",
    layers: [
      `${DOLL}/cloak/ratskin.png`,
      `${DOLL}/base/human_m.png`,
      `${DOLL}/body/robe_green_gold.png`,
      `${DOLL}/hair/boromir.png`,
      `${DOLL}/head/straw.png`,
      `${DOLL}/hand1/misc/bottle.png`,
      `${DOLL}/hand2/misc/book_yellow.png`,
    ],
    outline: "#facc15",
  },
  {
    key: "fortune-cave",
    name: "Bí động",
    scale: 2,
    draw: {
      palette: {
        k: "#14121c",
        a: "#3b3a4a",
        b: "#5d5c70",
        c: "#8b8aa0",
        g: "#4f7a3a",
        h: "#86b04f",
        d: "#07060c",
        e: "#1d4a55",
        f: "#4fd1c5",
      },
      rows: [
        ".........kkkkkk.........",
        ".......kkccccbbkk.......",
        "......kcchhcbbbbak......",
        ".....kchhggbbcbbaak.....",
        "....kcbggbbbccbbbaak....",
        "...kccbbkkkkkkkkbbaak...",
        "...kcbbkkddddddkkbbak...",
        "..kccbkkddddddddkkbaak..",
        "..kcbbkddddeeddddkbbak..",
        ".kccbkkdddeffedddkkbaak.",
        ".kcbbkddddeffeddddkbbak.",
        ".kcbbkdddeeffeedddkbbak.",
        "kccbbkddeeffffeeddkbbaak",
        "kcbbakddeffffffeddkabbak",
        "kcbaakdeeffffffeedkaabak",
        "kghaakdeffffffffedkaahgk",
        "ghhgkkkkkkkkkkkkkkkkghhg",
      ],
    },
  },

  // Đạo cụ nền. Cây và trụ đổ chặn đường, bụi cây đi xuyên được.
  {
    key: "prop-tree-1",
    name: "Cổ thụ 1",
    layers: [`${TREE}/mangrove1.png`],
    scale: 2,
    solid: TREE_SOLID,
  },
  {
    key: "prop-tree-2",
    name: "Cổ thụ 2",
    layers: [`${TREE}/mangrove2.png`],
    scale: 2,
    solid: TREE_SOLID,
  },
  {
    key: "prop-tree-3",
    name: "Cổ thụ 3",
    layers: [`${TREE}/mangrove3.png`],
    scale: 2,
    solid: TREE_SOLID,
  },
  { key: "prop-bush-1", name: "Bụi cây 1", layers: [`${MON}/fungi_plants/bush2.png`] },
  { key: "prop-bush-2", name: "Bụi cây 2", layers: [`${MON}/fungi_plants/bush4.png`] },
  { key: "prop-column-1", name: "Trụ đổ 1", layers: [`${COLUMN}_2.png`], solid: COLUMN_SOLID },
  { key: "prop-column-2", name: "Trụ đổ 2", layers: [`${COLUMN}_4.png`], solid: COLUMN_SOLID },
  { key: "prop-column-3", name: "Trụ đổ 3", layers: [`${COLUMN}_6.png`], solid: COLUMN_SOLID },

  ...ZONE_SPRITES,
];

/** Nền từng giới: các ô 32×32 rải theo hàm băm cố định thành một ảnh lặp 8×8 ô. */
export interface GroundEntry {
  readonly zoneId: string;
  readonly tiles: readonly string[];
  /** Nhân độ sáng để hợp với tông tối. */
  readonly light: number;
  readonly ambience: AmbienceKind;
  readonly props: readonly string[];
}

export const GROUND_TILES = 8;

export const GROUNDS: readonly GroundEntry[] = [
  {
    zoneId: "thanh-van-son",
    tiles: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `dcss/dngn/floor/lair${i}.png`),
    light: 1.35,
    ambience: "petals",
    props: [
      "prop-tree-1",
      "prop-tree-2",
      "prop-tree-3",
      "prop-bush-1",
      "prop-bush-2",
      "prop-bush-1",
      "prop-bush-2",
      "prop-column-1",
      "prop-column-2",
      "prop-column-3",
    ],
  },
  ...ZONE_GROUNDS,
];

/** Cảnh tĩnh ghép sẵn thành một ảnh cho giao diện. */
export interface SceneEntry {
  readonly key: string;
  /** Mỗi ký tự trong `rows` là một ô 32×32, chọn ngẫu nhiên trong danh sách gạch của nó. */
  readonly tiles: Readonly<Record<string, readonly string[]>>;
  readonly rows: readonly string[];
  /** Đồ vật vẽ chồng theo thứ tự: khóa trong SPRITES, hoặc file gốc. */
  readonly objects: readonly { sprite?: string; file?: string; x: number; y: number }[];
}

const VINES = [0, 1, 2, 3, 4, 5, 6];

export const SCENES: readonly SceneEntry[] = [
  {
    key: "scene-dong-phu",
    tiles: {
      "#": VINES.map((i) => `dcss/dngn/wall/wall_vines${i}.png`),
      ".": VINES.map((i) => `dcss/dngn/floor/floor_vines${i}.png`),
    },
    rows: ["################", "................", "................", "................"],
    objects: [
      ...Array.from({ length: 16 }, (_, i) => ({
        file: "dcss/dngn/wall/shadow_n.png",
        x: i * 32,
        y: 32,
      })),
      { file: "dcss/dngn/statues/statue_sword.png", x: 184, y: 20 },
      { file: "dcss/dngn/statues/statue_sword.png", x: 296, y: 20 },
      { file: "dcss/dngn/blue_fountain.png", x: 128, y: 40 },
      { file: "tu-ve/vat-pham/tu-kim-lo.png", x: 350, y: 42 },
      { file: "dcss/dngn/trees/mangrove1.png", x: 88, y: 28 },
      { file: "dcss/dngn/trees/mangrove2.png", x: 100, y: 84 },
      { file: "dcss/dngn/trees/mangrove3.png", x: 392, y: 34 },
      { file: "tu-ve/vat-pham/linh-chi.png", x: 146, y: 86 },
      { file: "tu-ve/vat-pham/tuyet-lien.png", x: 336, y: 88 },
      { file: "dcss/dngn/trees/mangrove1.png", x: 384, y: 86 },
      { file: "dcss/dngn/floor/tutorial_pad.png", x: 240, y: 68 },
      // Tu sĩ và linh sủng do màn Động phủ vẽ chồng lên, vì đổi theo người chơi.
    ],
  },
];

const byKey = new Map(SPRITES.map((s) => [s.key, s]));

export const hasSprite = (key: string): boolean => byKey.has(key);

export const spriteSolid = (key: string) => byKey.get(key)?.solid ?? null;

export const spriteScale = (key: string): number => byKey.get(key)?.scale ?? 1;

/** Góc cộng thêm (radian) khi xoay đạn theo hướng bay; null là không xoay. */
export function spriteFacing(key: string): number | null {
  const deg = byKey.get(key)?.facing;
  return deg === undefined ? null : (-deg * Math.PI) / 180;
}

export const characterSprite = (id: string): string => `tu-${id}`;
/** Nền động phủ riêng của tu sĩ, 160×112, vẽ sẵn trong art/tu-ve/dong-phu. */
export const homeScene = (id: string): string => `dong-phu-${id}`;
export const groundTexture = (zoneId: string): string => `ground-${zoneId}`;
