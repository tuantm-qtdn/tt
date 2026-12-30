import type { GroundEntry, Recolor, SpriteEntry } from "./sprite-manifest.ts";

/**
 * Hình của giới 2 đến 9 và các giới nhánh: 5 yêu thú, 2 tinh anh, 1 boss, đạo cụ và nền. Khóa yêu thú và mã giới phải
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

  // Giới nhánh: Vạn Kiếm Trủng
  monster("doan-kiem-linh", "Đoản kiếm linh", "nonliving/spectral_sbl"),
  monster("phi-kiem-linh", "Phi kiếm linh", "nonliving/spectral_lbl"),
  monster("phu-linh", "Phủ linh", "nonliving/spectral_axe"),
  monster("kiem-no", "Kiếm nô", "hell_knight"),
  monster("thiet-khoi", "Thiết khôi", "nonliving/iron_golem"),
  elite(
    "kiem-thi",
    "Huyết Kiếm Thi",
    "undead/vampire_knight",
    { hue: 350, saturation: 0.7, light: 1.8 },
    "#f87171",
  ),
  elite(
    "cu-thiet-khoi",
    "Cự Thiết Khôi Lỗi",
    "juggernaut",
    { hue: 45, saturation: 0.6 },
    "#facc15",
  ),
  boss("thiet-long", "Vạn Kiếm Thiết Long", "dragons/iron_dragon"),
  stone("prop-kiem-bia", "Kiếm cắm đá", "dngn/statues/statue_sword", {
    hue: 190,
    saturation: 0.25,
  }),
  stone("prop-kiem-tru", "Trụ gãy kiếm trủng", "dngn/statues/crumbled_column_6", {
    hue: 200,
    saturation: 0.15,
    light: 0.8,
  }),
  tree("prop-kiem-cay", "Cây khô kiếm trủng", "mangrove1", {
    hue: 210,
    saturation: 0.1,
    light: 0.7,
  }),
  plant("prop-kiem-co", "Cỏ sắt", "mon/fungi_plants/plant_crypt", { hue: 200, saturation: 0.2 }),

  // Giới nhánh: Cửu U Minh Phủ
  monster("du-hon", "Du hồn", "undead/lost_soul"),
  monster("quy-dau", "Quỷ đầu", "undead/curse_skull"),
  monster("nga-quy", "Ngạ quỷ", "undead/hungry_ghost"),
  monster("cau-hon-su", "Câu hồn sứ", "demons/reaper"),
  monster("thi-khoi", "Thi khôi", "undead/rotting_hulk"),
  elite(
    "minh-phu-phan-quan",
    "Minh Phủ Phán Quan",
    "undead/ancient_lich",
    { hue: 265, saturation: 0.6 },
    "#c084fc",
  ),
  elite(
    "quy-vuong",
    "Hoàng Tuyền Quỷ Vương",
    "undead/wight_king",
    { hue: 45, saturation: 0.7 },
    "#facc15",
  ),
  boss("cot-long", "Cửu U Cốt Long", "undead/bone_dragon"),
  stone("tru-chieu-hon", "Trụ chiêu hồn", "mon/statues/spooky_statue"),
  stone("prop-minh-tuong", "Tượng oan hồn", "dngn/statues/statue_wraith", {
    hue: 185,
    saturation: 0.2,
    light: 0.8,
  }),
  stone("prop-minh-bia", "Bia minh phủ", "dngn/altars/yredelemnul"),
  tree("prop-minh-cay", "Cây âm giới", "mangrove2", { hue: 185, saturation: 0.3, light: 0.6 }),
  plant("prop-minh-co", "Cỏ hoàng tuyền", "mon/fungi_plants/plant_crypt", {
    hue: 175,
    saturation: 0.45,
    light: 0.9,
  }),

  // Giới nhánh: Thái Hư Mê Lâm
  monster("vu-nga", "Vụ nga", "animals/ghost_moth"),
  monster("khieu-chu", "Khiêu chu", "animals/jumping_spider"),
  monster("kinh-cuc-yeu", "Kinh cức yêu", "fungi_plants/thorn_hunter"),
  monster("thu-nu", "Thụ nữ", "dryad"),
  monster("moc-khoi", "Mộc khôi", "nonliving/wood_golem"),
  elite(
    "vu-chu-vuong",
    "Mê Vụ Chu Vương",
    "animals/orb_spider",
    { hue: 190, saturation: 0.6, light: 1.3 },
    "#5eead4",
  ),
  elite(
    "thu-yeu-co",
    "Vạn Niên Thụ Yêu",
    "dryad",
    { hue: 300, saturation: 0.5, light: 1.2 },
    "#f472b6",
  ),
  boss("vu-giao", "Mê Vụ Yêu Giao", "forest_drake"),
  stone("linh-dang", "Linh đăng", "dngn/altars/makhleb_flame4", { hue: 42, saturation: 0.9 }),
  tree("prop-me-cay-1", "Cây mê lâm 1", "mangrove2", { hue: 150, saturation: 0.35, light: 0.8 }),
  tree("prop-me-cay-2", "Cây mê lâm 2", "mangrove3", { hue: 170, saturation: 0.3, light: 0.75 }),
  plant("prop-me-nam", "Nấm mê lâm", "mon/fungi_plants/deathcap", { hue: 165, saturation: 0.5 }),
  plant("prop-me-bui", "Bụi mê lâm", "mon/fungi_plants/bush3", {
    hue: 150,
    saturation: 0.4,
    light: 0.9,
  }),

  // Giới nhánh: Phần Thiên Cổ Trận
  monster("hoa-chau", "Hỏa châu", "nonliving/orb_of_fire"),
  monster("hoa-toan", "Hỏa toàn", "nonliving/fire_vortex1"),
  monster("dung-nham-quy", "Dung nham quỷ", "nonliving/molten_gargoyle"),
  monster("viem-ma", "Viêm ma", "demons/efreet"),
  monster("hoa-cu-nhan", "Hỏa cự nhân", "fire_giant"),
  elite(
    "xich-luyen-ma",
    "Xích Luyện Ma Tôn",
    "demons/hellion",
    { hue: 335, saturation: 0.75 },
    "#f472b6",
  ),
  elite(
    "hoa-xa-su",
    "Hỏa Xà Trận Sư",
    "salamander_mystic",
    { hue: 30, saturation: 0.85, light: 1.2 },
    "#fb923c",
  ),
  boss("phuong-hoang", "Phần Thiên Phượng Hoàng", "phoenix"),
  stone("prop-phan-tuong", "Tượng rồng trấn trận", "dngn/statues/statue_dragon", {
    hue: 15,
    saturation: 0.35,
    light: 0.8,
  }),
  stone("prop-phan-lo", "Lò trận", "dngn/altars/makhleb_flame4"),
  stone("prop-phan-tru", "Trụ trận", "dngn/statues/crumbled_column_1", {
    hue: 15,
    saturation: 0.4,
    light: 0.7,
  }),
  plant("prop-phan-gai", "Gai than", "mon/fungi_plants/briar_patch", {
    hue: 10,
    saturation: 0.6,
    light: 0.9,
  }),

  // Giới nhánh: Thái Cổ Sa Mạc
  monster("giap-trung", "Giáp trùng", "animals/boulder_beetle"),
  monster("sa-tich", "Sa tích", "animals/gila_monster"),
  monster("kim-hat", "Kim hạt", "animals/giant_scorpion"),
  monster("khuyen-ve", "Khuyển thủ vệ", "anubis_guard"),
  monster("thach-dung", "Thạch dũng", "nonliving/ushabti"),
  elite(
    "thien-hat-vuong",
    "Thiên Hạt Vương",
    "animals/emperor_scorpion",
    { hue: 5, saturation: 0.7, light: 1.2 },
    "#f87171",
  ),
  elite(
    "co-mo-tuong",
    "Cổ Mộ Tướng Quân",
    "undead/guardian_mummy",
    { hue: 175, saturation: 0.5 },
    "#5eead4",
  ),
  boss("nhan-su", "Nhân Diện Sư Vương", "sphinx"),
  stone("prop-sa-mo", "Quan tài cổ", "dngn/vaults/sarcophagus_sealed"),
  stone("prop-sa-meo", "Tượng linh miêu", "dngn/statues/statue_cat", { hue: 38, saturation: 0.35 }),
  stone("prop-sa-tru", "Trụ sa thạch", "dngn/statues/crumbled_column_1", {
    hue: 38,
    saturation: 0.35,
    light: 0.9,
  }),
  plant("prop-sa-gai", "Bụi gai khô", "mon/fungi_plants/briar_patch", {
    hue: 38,
    saturation: 0.45,
    light: 1.2,
  }),

  // Giới nhánh: Hỗn Độn Hải
  monster("tinh-nhuc", "Tinh nhục", "abyss/starcursed_mass"),
  monster("ta-tinh", "Tà tinh", "abyss/wretched_star"),
  monster("hon-don-giai", "Hỗn độn giải", "abyss/apocalypse_crab"),
  monster("vo-hinh-ma", "Vô hình ma", "aberration/unseen_horror"),
  monster("bach-nhan", "Bách nhãn", "eyes/great_orb_of_eyes"),
  elite(
    "gioi-phoc-gia",
    "Giới Phọc Giả",
    "abyss/worldbinder",
    { hue: 190, saturation: 0.6 },
    "#5eead4",
  ),
  elite("hon-don-su", "Hỗn Độn Chức Sư", "entropy_weaver", { hue: 45, saturation: 0.6 }, "#facc15"),
  {
    ...boss("hon-don-ma-than", "Hỗn Độn Ma Thần", "demons/tentacled_monstrosity"),
    recolor: { hue: 280, saturation: 0.65, light: 1.1 },
  },
  stone("prop-hon-tuong", "Tượng cổ tà", "dngn/statues/statue_ancient_evil", {
    hue: 250,
    saturation: 0.35,
    light: 0.8,
  }),
  stone("prop-hon-song", "Tượng song sinh", "dngn/statues/statue_twins", {
    hue: 220,
    saturation: 0.35,
    light: 0.8,
  }),
  stone("prop-hon-tinh", "Tinh thạch hỗn độn", "mon/statues/zot_statue"),
  plant("prop-hon-tua", "Tua hỗn độn", "mon/fungi_plants/plant_demonic", {
    hue: 215,
    saturation: 0.6,
  }),

  // Giới nhánh: Thiên Quang Thánh Điện
  {
    ...monster("quang-tinh", "Quang tinh", "nonliving/fulminant_prism1"),
    recolor: { hue: 48, saturation: 0.9, light: 1.1 },
  },
  monster("quang-luan", "Quang luân", "holy/ophan"),
  {
    ...monster("thanh-ve", "Thánh vệ", "holy/angel"),
    recolor: { hue: 205, saturation: 0.35, light: 1.05 },
  },
  monster("su-thuu", "Sư thứu", "griffon"),
  monster("song-dien-dong", "Song diện thiên đồng", "holy/cherub"),
  elite(
    "kim-duc-tuong",
    "Kim Dực Thiên Tướng",
    "holy/daeva",
    { hue: 48, saturation: 0.85, light: 1.1 },
    "#fde047",
  ),
  elite(
    "than-nguu",
    "Thánh Quang Thần Ngưu",
    "holy/apis",
    { hue: 44, saturation: 0.75, light: 2.6 },
    "#fef3c7",
  ),
  boss("luc-duc-quang-ton", "Lục Dực Quang Tôn", "holy/seraph"),
  tree("prop-quang-cay", "Cây kim quang", "tree1_yellow", { hue: 46, saturation: 0.6, light: 1.1 }),
  plant("prop-quang-bui", "Bụi quang thảo", "mon/fungi_plants/bush2", {
    hue: 50,
    saturation: 0.5,
    light: 1.3,
  }),
  stone("prop-quang-tuong", "Tượng thiên sứ", "dngn/statues/statue_angel", {
    hue: 42,
    saturation: 0.3,
    light: 1.15,
  }),
  stone("prop-quang-dan", "Quang đàn", "dngn/altars/shining_one"),
  stone("prop-quang-lu", "Lư trắng", "dngn/altars/elyvilon"),
  stone("prop-quang-tru", "Cột thánh điện", "dngn/statues/crumbled_column_3"),

  // Giới nhánh: Thiên Cơ Khôi Thành
  monster("phi-nhan", "Phi nhận", "nonliving/twister1"),
  {
    ...monster("co-quan-mau", "Cơ quan mâu", "nonliving/spectral_spear"),
    recolor: { hue: 35, saturation: 0.6, light: 1.1 },
  },
  monster("thiet-ve", "Thiết vệ", "vault_guard"),
  monster("co-quan-khoi", "Cơ quan khôi", "nonliving/spellforged_servitor"),
  monster("tu-thiet-khoi", "Tú thiết khôi", "nonliving/iron_elemental"),
  elite(
    "thien-co-thong-linh",
    "Thiên Cơ Thống Lĩnh",
    "vault_warden",
    { hue: 200, saturation: 0.55, light: 1.1 },
    "#7dd3fc",
  ),
  elite(
    "huyen-thiet-cu-than",
    "Huyền Thiết Cự Thần",
    "unique/iron_giant",
    { hue: 30, saturation: 0.45 },
    "#fb923c",
  ),
  boss("ngan-long", "Bách Luyện Ngân Long", "dragons/quicksilver_dragon"),
  stone("prop-co-tuong", "Tượng thiết khôi", "dngn/statues/statue_iron_golem"),
  stone("prop-co-may", "Lò cơ quan", "dngn/vaults/machine_tukima"),
  stone("prop-co-dan", "Đàn rèn kiếm", "dngn/altars/okawaru"),
  stone("prop-co-tru", "Trụ thép", "dngn/statues/crumbled_column_3", {
    hue: 205,
    saturation: 0.2,
    light: 0.75,
  }),
  plant("prop-co-gai", "Dây thép gai", "mon/fungi_plants/briar_patch", {
    hue: 205,
    saturation: 0.15,
    light: 1.1,
  }),

  // Giới nhánh: Quy Khư Thâm Uyên
  monster("hai-mau", "Hải mẫu", "animals/jellyfish"),
  monster("xich-lan-ngu", "Xích lân ngư", "animals/giant_goldfish"),
  monster("giao-nhan", "Giao nhân", "merfolk_impaler_water"),
  monster("hung-sa", "Hung sa", "aquatic/shark"),
  monster("huyen-quy", "Huyền quy", "animals/alligator_snapping_turtle"),
  elite(
    "giao-nu-vuong",
    "Giao Nhân Nữ Vương",
    "unique/ilsuiw_water",
    { hue: 300, saturation: 0.55, light: 1.1 },
    "#f472b6",
  ),
  elite(
    "loi-man-vuong",
    "Thâm Uyên Man Vương",
    "aquatic/electric_eel",
    { hue: 170, saturation: 0.7, light: 1.3 },
    "#5eead4",
  ),
  {
    ...boss("quy-khu-hai-ma", "Quy Khư Hải Ma", "aquatic/kraken_head"),
    recolor: { hue: 215, saturation: 0.5, light: 0.95 },
  },
  plant("prop-khu-san-ho", "San hô đỏ", "mon/fungi_plants/bush3", {
    hue: 350,
    saturation: 0.65,
    light: 1.2,
  }),
  plant("prop-khu-tao", "Tảo biển", "mon/fungi_plants/plant_demonic", {
    hue: 150,
    saturation: 0.6,
    light: 0.9,
  }),
  stone("prop-khu-tuong", "Tượng giao nhân", "dngn/statues/statue_mermaid", {
    hue: 185,
    saturation: 0.3,
    light: 0.9,
  }),
  stone("prop-khu-oc", "Tượng ốc", "dngn/statues/statue_snail", {
    hue: 25,
    saturation: 0.35,
    light: 0.95,
  }),
  stone("prop-khu-tru", "Trụ thủy cung", "dngn/statues/crumbled_column_1", {
    hue: 190,
    saturation: 0.35,
    light: 0.8,
  }),

  // Giới nhánh: Kiến Mộc Thần Khư
  {
    ...monster("ngoc-diep", "Ngọc điệp", "animals/butterfly7"),
    recolor: { hue: 160, saturation: 0.7, light: 1.15 },
  },
  monster("linh-phong", "Linh phong", "animals/killer_bee"),
  monster("moc-dong", "Mộc đồng", "faun"),
  monster("diep-tinh", "Diệp tinh", "spriggan/spriggan_berserker"),
  {
    ...monster("thanh-ngoc-tuong", "Thanh ngọc tượng", "animals/elephant"),
    recolor: { hue: 165, saturation: 0.45, light: 1.05 },
  },
  elite(
    "phong-hau",
    "Kim Phong Nữ Vương",
    "animals/queen_bee",
    { hue: 48, saturation: 0.9, light: 1.1 },
    "#fde047",
  ),
  elite(
    "van-diep-su",
    "Vạn Diệp Thần Sư",
    "spriggan/spriggan_druid",
    { hue: 130, saturation: 0.6, light: 1.1 },
    "#4ade80",
  ),
  {
    ...boss("cau-mang", "Câu Mang Yêu Thần", "harpy"),
    recolor: { hue: 145, saturation: 0.6, light: 1.15 },
  },
  tree("prop-kien-cay-1", "Cây Kiến Mộc 1", "tree2_yellow", { hue: 95, saturation: 0.5 }),
  tree("prop-kien-cay-2", "Cây Kiến Mộc 2", "tree1_lightred", { hue: 335, saturation: 0.45 }),
  plant("prop-kien-bui", "Bụi linh thảo", "mon/fungi_plants/bush4", {
    hue: 120,
    saturation: 0.5,
    light: 1.1,
  }),
  stone("prop-kien-tuong", "Tượng voi ngọc", "dngn/vaults/statue_elephant_jade"),
  stone("prop-kien-dan", "Hoa đàn", "dngn/altars/fedhas"),
  stone("prop-kien-tru", "Trụ rêu", "dngn/statues/crumbled_column_5", {
    hue: 130,
    saturation: 0.25,
    light: 0.85,
  }),

  // Giới nhánh: Côn Luân Thiên Môn
  monster("thach-thu", "Thạch thử", "animals/quokka"),
  monster("van-duong", "Vân dương", "animals/sheep"),
  monster("vu-nhan", "Vũ nhân", "tengu_warrior"),
  monster("duc-su", "Dực sư", "manticore"),
  monster("doc-nhan-luc-si", "Độc nhãn lực sĩ", "cyclops"),
  elite(
    "thien-mon-ve",
    "Thiên Môn Vệ Tướng",
    "vault_sentinel",
    { hue: 42, saturation: 0.7, light: 1.15 },
    "#fcd34d",
  ),
  elite(
    "cu-linh-than",
    "Cự Linh Thần",
    "unique/polyphemus",
    { hue: 28, saturation: 0.55 },
    "#fb923c",
  ),
  {
    ...boss("khai-minh-thu", "Cửu Đầu Khai Minh Thú", "unique/lernaean_hydra09"),
    recolor: { hue: 40, saturation: 0.75, light: 1.25 },
  },
  stone("cong-sinh", "Sinh môn", "dngn/gateways/stone_arch", {
    hue: 140,
    saturation: 0.7,
    light: 1.4,
  }),
  stone("cong-thuong", "Thương môn", "dngn/gateways/stone_arch", {
    hue: 18,
    saturation: 0.85,
    light: 1.4,
  }),
  stone("cong-tu", "Tử môn", "dngn/gateways/stone_arch", {
    hue: 275,
    saturation: 0.7,
    light: 1.3,
  }),
  stone("prop-con-rong", "Tượng thần điểu", "dngn/statues/statue_dragon", {
    hue: 40,
    saturation: 0.25,
    light: 1.05,
  }),
  stone("prop-con-ho", "Tượng linh miêu", "dngn/statues/statue_cat", {
    hue: 40,
    saturation: 0.25,
    light: 1.05,
  }),
  stone("prop-con-vang", "Kim tượng", "dngn/vaults/golden_statue_1"),
  stone("prop-con-dan", "Kim đàn", "dngn/altars/gozag0"),
  stone("prop-con-tru", "Trụ trời", "dngn/statues/crumbled_column_5"),
  plant("prop-con-co", "Cỏ núi", "mon/fungi_plants/bush2", {
    hue: 60,
    saturation: 0.35,
    light: 1.1,
  }),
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
  {
    zoneId: "van-kiem-trung",
    tiles: tiles("rect_gray", 0, 3),
    light: 1.3,
    ambience: "snow",
    props: props("kiem-bia", "kiem-bia", "kiem-bia", "kiem-tru", "kiem-cay", "kiem-co", "kiem-co"),
  },
  {
    zoneId: "cuu-u-minh-phu",
    tiles: tiles("green_bones", 1, 12),
    light: 0.85,
    ambience: "fog",
    props: props("minh-tuong", "minh-bia", "minh-cay", "minh-cay", "minh-co", "minh-co", "minh-co"),
  },
  {
    zoneId: "thai-hu-me-lam",
    tiles: tiles("moss", 0, 3),
    light: 1.3,
    ambience: "fog",
    props: props("me-cay-1", "me-cay-2", "me-cay-1", "me-nam", "me-bui", "me-bui"),
  },
  {
    zoneId: "phan-thien-co-tran",
    tiles: tiles("infernal", 1, 8),
    light: 1.1,
    ambience: "embers",
    props: props("phan-tuong", "phan-lo", "phan-tru", "phan-tru", "phan-gai", "phan-gai"),
  },
  {
    zoneId: "thai-co-sa-mac",
    tiles: tiles("sand", 1, 8),
    light: 0.6,
    ambience: "dust",
    props: props("sa-mo", "sa-meo", "sa-tru", "sa-tru", "sa-gai", "sa-gai", "sa-gai"),
  },
  {
    zoneId: "hon-don-hai",
    tiles: tiles("frozen", 0, 12),
    light: 0.42,
    ambience: "stars",
    props: props("hon-tuong", "hon-song", "hon-tinh", "hon-tua", "hon-tua", "hon-tua"),
  },
  {
    zoneId: "thien-quang-dien",
    tiles: tiles("limestone", 0, 9),
    light: 0.6,
    ambience: "motes",
    props: props(
      "quang-cay",
      "quang-bui",
      "quang-bui",
      "quang-tuong",
      "quang-dan",
      "quang-lu",
      "quang-tru",
      "quang-tru",
    ),
  },
  {
    zoneId: "thien-co-thanh",
    tiles: tiles("mesh", 0, 3),
    light: 1.9,
    ambience: "embers",
    props: props("co-tuong", "co-may", "co-dan", "co-tru", "co-tru", "co-gai", "co-gai"),
  },
  {
    zoneId: "quy-khu-tham-uyen",
    tiles: tiles("shoals_deep_water", 0, 11),
    light: 0.75,
    ambience: "bubbles",
    props: props(
      "khu-san-ho",
      "khu-san-ho",
      "khu-tao",
      "khu-tao",
      "khu-tuong",
      "khu-oc",
      "khu-tru",
    ),
  },
  {
    zoneId: "kien-moc-than-khu",
    tiles: tiles("snake-a", 0, 3),
    light: 0.8,
    ambience: "petals",
    props: props(
      "kien-cay-1",
      "kien-cay-1",
      "kien-cay-2",
      "kien-bui",
      "kien-bui",
      "kien-tuong",
      "kien-dan",
      "kien-tru",
    ),
  },
  {
    zoneId: "con-luan-thien-mon",
    tiles: tiles("pebble_brown", 0, 8),
    light: 1.5,
    ambience: "dust",
    props: props(
      "con-rong",
      "con-ho",
      "con-vang",
      "con-dan",
      "con-tru",
      "con-tru",
      "con-co",
      "con-co",
    ),
  },
];
