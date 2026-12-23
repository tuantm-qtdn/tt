import type { GroundEntry, Recolor, SpriteEntry } from "./sprite-manifest.ts";

/**
 * Hình của giới 2 đến 9: 5 yêu thú, 2 tinh anh, 1 boss, đạo cụ và nền. Khóa yêu thú và mã giới phải
 * trùng mã trong shared/data khi dữ liệu các giới này được thêm.
 */
const MON = "dcss/mon";
const DNGN = "dcss/dngn";

const monster = (key: string, name: string, file: string): SpriteEntry => ({
  key,
  name,
  layers: [`${MON}/${file}.png`],
});

const elite = (
  key: string,
  name: string,
  file: string,
  recolor: Recolor,
  outline: string,
): SpriteEntry => ({ ...monster(key, name, file), recolor, outline, scale: 2 });

const boss = (key: string, name: string, file: string): SpriteEntry => ({
  ...monster(key, name, file),
  outline: "#c084fc",
  scale: 3,
});

/** Đạo cụ đi xuyên được. */
const plant = (key: string, name: string, file: string, recolor?: Recolor): SpriteEntry => ({
  key,
  name,
  layers: [`dcss/${file}.png`],
  ...(recolor ? { recolor } : {}),
});

/** Tượng, trụ, tảng băng: chặn đường, cỡ gốc. */
const stone = (key: string, name: string, file: string, recolor?: Recolor): SpriteEntry => ({
  ...plant(key, name, file, recolor),
  solid: { radius: 11, dy: 4 },
});

/** Cây lớn: chặn đường, phóng gấp đôi. */
const tree = (key: string, name: string, file: string, recolor?: Recolor): SpriteEntry => ({
  ...plant(key, name, `dngn/trees/${file}`, recolor),
  scale: 2,
  solid: { radius: 24, dy: 0 },
});

export const ZONE_SPRITES: readonly SpriteEntry[] = [
  // 2. Vạn Độc Trạch
  monster("doc-thiem", "Độc thiềm", "animals/spiny_frog"),
  monster("thuy-xa", "Thủy xà", "animals/water_moccasin"),
  monster("muoi-yeu", "Muỗi yêu", "animals/vampire_mosquito"),
  monster("nam-doc", "Nấm độc", "fungi_plants/wandering_mushroom"),
  monster("bun-thi", "Bùn thi", "undead/bog_body"),
  elite(
    "thiem-vuong",
    "Bích Nhãn Thiềm Vương",
    "animals/spiny_frog",
    { hue: 130, saturation: 0.6 },
    "#4ade80",
  ),
  elite(
    "nam-mau",
    "Vạn Độc Nấm Mẫu",
    "fungi_plants/wandering_mushroom",
    { hue: 285, saturation: 0.5, light: 0.9 },
    "#c084fc",
  ),
  boss("doc-long", "Độc Long", "dragons/swamp_dragon"),
  tree("prop-doc-cay-1", "Cây đầm lầy 1", "mangrove2", { hue: 65, saturation: 0.4, light: 0.8 }),
  tree("prop-doc-cay-2", "Cây đầm lầy 2", "mangrove3", { hue: 45, saturation: 0.35, light: 0.7 }),
  plant("prop-doc-gai", "Bụi gai", "mon/fungi_plants/briar_patch"),
  plant("prop-doc-bui", "Bụi độc", "mon/fungi_plants/bush3", { hue: 65, saturation: 0.5 }),
  stone("prop-doc-nhot", "Gò nhớt", "dngn/altars/jiyva01", {
    hue: 80,
    saturation: 0.5,
    light: 0.8,
  }),

  // 3. Hỏa Diễm Sơn
  monster("hoa-buc", "Hỏa bức", "animals/fire_bat"),
  monster("hoa-giai", "Hỏa giải", "animals/fire_crab"),
  monster("dia-nguc-khuyen", "Địa ngục khuyển", "animals/hell_hound"),
  monster("hoa-linh", "Hỏa linh", "nonliving/fire_elemental"),
  monster("hoa-xa-nhan", "Hỏa xà nhân", "salamander"),
  elite(
    "viem-khuyen-vuong",
    "Viêm Khuyển Vương",
    "animals/hell_hound",
    { hue: 35, saturation: 0.75, light: 1.5 },
    "#fb923c",
  ),
  elite(
    "dung-nham-giai",
    "Dung Nham Cự Giải",
    "animals/fire_crab",
    { hue: 5, saturation: 0.8 },
    "#f87171",
  ),
  boss("xich-diem-ma-vuong", "Xích Diễm Ma Vương", "demons/balrug"),
  tree("prop-hoa-cay-1", "Cây cháy 1", "mangrove1", { hue: 15, saturation: 0.35, light: 0.55 }),
  tree("prop-hoa-cay-2", "Cây cháy 2", "mangrove2", { hue: 10, saturation: 0.5, light: 0.6 }),
  plant("prop-hoa-gai", "Gai lửa", "mon/fungi_plants/briar_patch", {
    hue: 18,
    saturation: 0.8,
    light: 1.3,
  }),
  stone("prop-hoa-tuong", "Tượng quỷ sắt", "dngn/statues/statue_iron"),
  stone("prop-hoa-dan", "Hỏa đàn", "dngn/altars/makhleb_flame1"),
  stone("prop-hoa-tru", "Trụ nung", "dngn/statues/crumbled_column_4", {
    hue: 10,
    saturation: 0.35,
    light: 0.8,
  }),

  // 4. Hàn Băng Cốc
  monster("bang-thu", "Băng thú", "animals/ice_beast"),
  monster("tuyet-hung", "Tuyết hùng", "animals/polar_bear"),
  monster("bang-ma", "Băng ma", "demons/ice_devil"),
  monster("han-bang-cu-nhan", "Hàn băng cự nhân", "frost_giant"),
  monster("han-hon", "Hàn hồn", "undead/drowned_soul"),
  elite(
    "tuyet-hung-vuong",
    "Tuyết Hùng Vương",
    "animals/polar_bear",
    { hue: 210, saturation: 0.45 },
    "#60a5fa",
  ),
  elite(
    "bang-phach-ma",
    "Băng Phách Ma Tướng",
    "demons/ice_devil",
    { hue: 260, saturation: 0.5 },
    "#c4b5fd",
  ),
  boss("bang-long", "Băng Long", "dragons/ice_dragon"),
  tree("prop-bang-cay-1", "Cây tuyết 1", "mangrove1", { hue: 200, saturation: 0.3, light: 1.6 }),
  tree("prop-bang-cay-2", "Cây tuyết 2", "mangrove3", { hue: 205, saturation: 0.25, light: 1.8 }),
  plant("prop-bang-bui", "Bụi tuyết", "mon/fungi_plants/bush2", {
    hue: 200,
    saturation: 0.3,
    light: 1.7,
  }),
  stone("prop-bang-khoi-1", "Khối băng 1", "mon/statues/block_of_ice"),
  stone("prop-bang-khoi-2", "Khối băng 2", "mon/statues/block_of_ice2"),
  stone("prop-bang-tru", "Trụ tuyết", "mon/statues/pillar_of_salt", {
    hue: 200,
    saturation: 0.25,
  }),

  // 5. Cổ Chiến Trường
  monster("tan-binh", "Tàn binh", "undead/skeletal_warrior"),
  monster("cuong-thi", "Cương thi", "undead/jiangshi"),
  monster("chien-hon", "Chiến hồn", "undead/phantasmal_warrior"),
  monster("thuc-thi-quy", "Thực thi quỷ", "undead/ghoul"),
  monster("phi-dau-lau", "Phi đầu lâu", "undead/flying_skull"),
  elite(
    "thi-vuong",
    "Thiết Giáp Thi Vương",
    "undead/jiangshi",
    { hue: 0, saturation: 0.55 },
    "#f87171",
  ),
  elite(
    "bach-cot-tuong",
    "Bạch Cốt Tướng Quân",
    "undead/skeletal_warrior",
    { hue: 45, saturation: 0.6 },
    "#f3d98b",
  ),
  boss("minh-tuong", "Minh Tướng", "death_knight"),
  tree("prop-chien-cay-1", "Cây khô 1", "mangrove1", { hue: 40, saturation: 0.1, light: 0.8 }),
  plant("prop-chien-co", "Cỏ úa", "mon/fungi_plants/plant_crypt"),
  stone("prop-chien-kiem", "Bia kiếm", "dngn/statues/statue_sword"),
  stone("prop-chien-tuong", "Tượng chiến binh", "dngn/statues/statue_archer"),
  stone("prop-chien-sau", "Gò đầu lâu", "dngn/altars/kikubaaqudgha"),
  stone("prop-chien-tru", "Trụ gãy", "dngn/statues/crumbled_column_6"),

  // 6. Huyết Hải
  monster("huyet-dia", "Huyết đỉa", "animals/giant_leech"),
  monster("huyet-trung", "Huyết trùng", "animals/worm"),
  monster("huyet-quy", "Huyết quỷ", "demons/crimson_imp"),
  monster("lot-da-quy", "Lột da quỷ", "undead/flayed_ghost"),
  monster("huyet-ma", "Huyết ma", "undead/vampire"),
  elite(
    "huyet-dia-vuong",
    "Huyết Đỉa Vương",
    "animals/giant_leech",
    { hue: 320, saturation: 0.6 },
    "#f472b6",
  ),
  elite(
    "huyet-ma-cong",
    "Huyết Ma Công Tước",
    "undead/vampire",
    { hue: 0, saturation: 0.75, light: 1.2 },
    "#f87171",
  ),
  boss("huyet-hai-ma-vien", "Huyết Hải Ma Viên", "demons/hell_beast"),
  tree("prop-huyet-cay-1", "Cây máu 1", "mangrove1", { hue: 350, saturation: 0.6, light: 0.75 }),
  tree("prop-huyet-cay-2", "Cây máu 2", "mangrove3", { hue: 0, saturation: 0.5, light: 0.65 }),
  plant("prop-huyet-tua", "Tua máu", "mon/fungi_plants/plant_demonic", {
    hue: 350,
    saturation: 0.7,
    light: 0.8,
  }),
  stone("prop-huyet-tri", "Huyết trì", "dngn/blood_fountain"),
  stone("prop-huyet-tuong", "Tượng quỷ", "dngn/statues/statue_demonic_bust", {
    hue: 0,
    saturation: 0.3,
    light: 0.9,
  }),

  // 7. Lôi Vực
  monster("loi-thu", "Lôi thú", "animals/raiju"),
  monster("dien-xa", "Điện xà", "animals/shock_serpent"),
  monster("loi-cau", "Lôi cầu", "nonliving/ball_lightning"),
  monster("loi-nhan", "Lôi nhân", "nonliving/electric_golem"),
  monster("loi-ma", "Lôi ma", "demons/blizzard_demon"),
  elite(
    "loi-thu-vuong",
    "Tử Lôi Thú Vương",
    "animals/raiju",
    { hue: 275, saturation: 0.7 },
    "#c084fc",
  ),
  elite(
    "kim-loi-nhan",
    "Kim Lôi Cự Nhân",
    "nonliving/electric_golem",
    { hue: 48, saturation: 0.85 },
    "#facc15",
  ),
  boss("loi-long", "Lôi Long", "dragons/storm_dragon"),
  stone("prop-loi-bia-1", "Bia dẫn lôi 1", "mon/statues/obelisk", {
    hue: 195,
    saturation: 0.5,
    light: 0.8,
  }),
  stone("prop-loi-bia-2", "Bia dẫn lôi 2", "mon/statues/obelisk", {
    hue: 265,
    saturation: 0.5,
    light: 0.7,
  }),
  stone("prop-loi-dan", "Lôi đàn", "dngn/altars/qazlal0"),
  stone("prop-loi-tru", "Trụ đá", "dngn/statues/crumbled_column_2", {
    hue: 195,
    saturation: 0.25,
    light: 0.8,
  }),
  tree("prop-loi-cay", "Cây sét đánh", "mangrove1", { hue: 195, saturation: 0.35, light: 0.7 }),
  plant("prop-loi-co", "Cỏ điện", "mon/fungi_plants/plant_crypt", {
    hue: 190,
    saturation: 0.6,
  }),

  // 8. Hư Không Loạn Lưu
  monster("hu-anh", "Hư ảnh", "undead/shadow"),
  monster("nhan-ma", "Nhãn ma", "demons/chaos_spawn2"),
  monster("khong-gian-xoay", "Không gian xoáy", "nonliving/spatial_vortex1"),
  monster("anh-ma", "Ảnh ma", "demons/shadow_fiend"),
  monster("phe-hon", "Phệ hồn", "demons/soul_eater"),
  elite(
    "phe-hon-vuong",
    "Phệ Hồn Vương",
    "demons/soul_eater",
    { hue: 265, saturation: 0.55, light: 1.5 },
    "#c084fc",
  ),
  elite(
    "thien-nhan-ma",
    "Thiên Nhãn Ma",
    "demons/chaos_spawn2",
    { hue: 175, saturation: 0.75 },
    "#5eead4",
  ),
  boss("u-minh-quy-hau", "U Minh Quỷ Hậu", "undead/silent_spectre"),
  stone("prop-hu-bia", "Bia hư không", "mon/statues/obelisk", {
    hue: 275,
    saturation: 0.55,
    light: 0.75,
  }),
  stone("prop-hu-cau", "Cầu đá", "dngn/statues/statue_orb", {
    hue: 265,
    saturation: 0.35,
    light: 0.9,
  }),
  stone("prop-hu-tam-giac", "Cổng tam giác", "dngn/statues/statue_triangle", {
    hue: 230,
    saturation: 0.35,
  }),
  stone("prop-hu-dan", "Hư không đàn", "dngn/altars/lugonu"),
  plant("prop-hu-tua", "Tua hư không", "mon/fungi_plants/plant_demonic"),
  tree("prop-hu-cay", "Cây hư không", "mangrove3", { hue: 270, saturation: 0.45, light: 0.7 }),

  // 9. Thiên Kiếp Đài
  monster("thach-ve", "Thạch vệ", "nonliving/guardian_golem"),
  monster("nhat-ma", "Nhật ma", "demons/sun_demon"),
  monster("loi-tuong", "Lôi tướng", "titan"),
  monster("la-sat", "La sát", "demons/rakshasa"),
  monster("tinh-the-ve", "Tinh thể vệ", "nonliving/crystal_guardian"),
  elite(
    "kim-giap-ve",
    "Kim Giáp Thiên Vệ",
    "nonliving/guardian_golem",
    { hue: 45, saturation: 0.75 },
    "#facc15",
  ),
  elite(
    "la-sat-vuong",
    "La Sát Vương",
    "demons/rakshasa",
    { hue: 355, saturation: 0.7 },
    "#f87171",
  ),
  boss("kim-long", "Kim Long", "dragons/golden_dragon"),
  tree("prop-thien-cay-1", "Kim diệp thụ 1", "tree1_yellow"),
  tree("prop-thien-cay-2", "Kim diệp thụ 2", "tree2_red"),
  stone("prop-thien-tuong-1", "Tượng vàng 1", "dngn/vaults/golden_statue_1"),
  stone("prop-thien-tuong-2", "Tượng vàng 2", "dngn/vaults/golden_statue_2"),
  stone("prop-thien-tru", "Cột ngọc", "dngn/statues/crumbled_column_1"),
  stone("prop-thien-dan", "Thiên đàn", "dngn/altars/zin"),
];

const tiles = (file: string, from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, i) => `${DNGN}/floor/${file}${from + i}.png`);

/** Đạo cụ có thể lặp trong danh sách để hay gặp hơn. */
const props = (...keys: readonly string[]): string[] => keys.map((k) => `prop-${k}`);

export const ZONE_GROUNDS: readonly GroundEntry[] = [
  {
    zoneId: "van-doc-trach",
    tiles: tiles("swamp", 0, 3),
    light: 0.8,
    ambience: "fog",
    props: props(
      "doc-cay-1",
      "doc-cay-2",
      "doc-cay-1",
      "doc-gai",
      "doc-gai",
      "doc-bui",
      "doc-nhot",
    ),
  },
  {
    zoneId: "hoa-diem-son",
    tiles: tiles("volcanic_floor", 0, 6),
    light: 0.75,
    ambience: "embers",
    props: props("hoa-cay-1", "hoa-cay-2", "hoa-gai", "hoa-gai", "hoa-tuong", "hoa-dan", "hoa-tru"),
  },
  {
    zoneId: "han-bang-coc",
    tiles: tiles("ice", 0, 3),
    light: 0.6,
    ambience: "snow",
    props: props(
      "bang-cay-1",
      "bang-cay-2",
      "bang-bui",
      "bang-bui",
      "bang-khoi-1",
      "bang-khoi-2",
      "bang-tru",
    ),
  },
  {
    zoneId: "co-chien-truong",
    tiles: tiles("grey_dirt", 0, 7),
    light: 1.2,
    ambience: "fog",
    props: props(
      "chien-cay-1",
      "chien-co",
      "chien-co",
      "chien-kiem",
      "chien-kiem",
      "chien-tuong",
      "chien-sau",
      "chien-tru",
    ),
  },
  {
    zoneId: "huyet-hai",
    tiles: tiles("demonic_red", 1, 9),
    light: 0.75,
    ambience: "rain",
    props: props(
      "huyet-cay-1",
      "huyet-cay-2",
      "huyet-tua",
      "huyet-tua",
      "huyet-tri",
      "huyet-tuong",
    ),
  },
  {
    zoneId: "loi-vuc",
    tiles: ["01", "02", "03", "04", "05", "06", "07", "08"].map(
      (n) => `${DNGN}/floor/black_cobalt${n}.png`,
    ),
    light: 1.2,
    ambience: "storm",
    props: props("loi-cay", "loi-co", "loi-co", "loi-bia-1", "loi-bia-2", "loi-dan", "loi-tru"),
  },
  {
    zoneId: "hu-khong-loan-luu",
    tiles: tiles("marble_floor", 1, 6),
    light: 1,
    ambience: "stars",
    props: props("hu-cay", "hu-tua", "hu-tua", "hu-bia", "hu-cau", "hu-tam-giac", "hu-dan"),
  },
  {
    zoneId: "thien-kiep-dai",
    tiles: tiles("white_marble", 0, 9),
    light: 0.42,
    ambience: "storm",
    props: props(
      "thien-cay-1",
      "thien-cay-2",
      "thien-tuong-1",
      "thien-tuong-2",
      "thien-tru",
      "thien-tru",
      "thien-dan",
    ),
  },
];
