import type { FxEntry } from "./fx-manifest.ts";

type Extra = Partial<Omit<FxEntry, "key" | "id" | "use" | "compact">>;

/** Hiệu ứng tự vẽ, mã nguồn ở apps/web/fx/tt/<tên>.js; cùng một hình có thể xuất nhiều màu. */
const own = (key: string, file: string, use: string, extra: Extra = {}): FxEntry => ({
  key,
  id: `tt/${file}`,
  use,
  seed: 1,
  compact: true,
  ...extra,
});
const facing = { directional: true } as const;
const ground = { grounded: true } as const;

/** Đòn đập và nổ thường của boss theo hệ của giới: `boss-dap-<hệ>`. */
const SLAMS = [
  ["kim", "kim", "kiem", "kiếm quang cắm xuống"],
  ["moc", "moc", "re", "rễ gai trồi lên"],
  ["thuy", "thuy", "bang", "cột băng mọc lên"],
  ["hoa", "hoa", "lua", "địa hỏa phun trào"],
  ["tho", "tho", "da", "măng đá trồi lên"],
  ["loi", "loi", "set", "năm đạo lôi cùng giáng"],
  ["quang", "quang", "sang", "cột thánh quang"],
  ["am", "am", "vuot", "vuốt quỷ thò lên"],
  ["hon-don", "hon-don", "da", "hư không vỡ thành mảnh"],
] as const;

export const OWN_FX: readonly FxEntry[] = [
  // Linh đàn (kỳ ngộ trong trận)
  own("dan-cho", "dan-cho", "Linh đàn đang chờ: thái cực giữa tám quẻ"),
  own("dan-bat-quai", "dan-bat-quai", "Linh đàn: đứng trong trận bát quái"),
  own("dan-sat", "dan-sat", "Linh đàn: diệt yêu thú, không dính đòn", ground),

  // Đòn boss
  ...SLAMS.map(([el, he, kieu, what]) =>
    own(`boss-dap-${el}`, "dap", `Boss nện đất: ${what}`, { ...ground, options: { he, kieu } }),
  ),
  own("boss-re", "gai-moc", "Rễ đâm", { ...ground, options: { he: "moc", kieu: "re" } }),
  own("boss-lua", "gai-moc", "Hỏa trụ chữ thập, Viêm xung", {
    ...ground,
    options: { he: "hoa", kieu: "lua" },
  }),
  own("boss-dam-doc", "doc-vuc", "Vũng độc của Phun độc", { options: { he: "moc" } }),
  own("boss-xuong", "gai-moc", "Lồng xương", {
    ...ground,
    options: { he: "xuong", kieu: "xuong" },
  }),
  own("boss-phun-doc", "phun", "Phun độc, Độc vụ xoay", facing),
  own("boss-ban-nguyet", "nguyet", "Bán nguyệt trảm", facing),
  own("boss-quat-duoi", "nguyet", "Quật đuôi", { options: { he: "ngoc", span: Math.PI * 2 } }),
  own("boss-quan-hon", "quan-hon", "Quân hồn xung phong", facing),
  own("boss-huyet-tran", "huyet-tran", "Huyết giới"),
  own("boss-kiem", "kiem-bay", "Hồi toàn kiếm", { ...facing, options: { he: "kim", dai: 36 } }),
  own("boss-kiem-roi", "roi", "Kiếm vũ bàn cờ", {
    ...ground,
    options: { he: "kim", kieu: "kiem" },
  }),
  own("boss-long-vu", "roi", "Hỏa vũ", { ...ground, options: { he: "hoa", kieu: "long" } }),
  own("boss-loi-giang", "roi", "Cửu thiên lôi, Dẫn lôi", {
    ...ground,
    options: { he: "loi", kieu: "set" },
  }),
  own("boss-song-am", "song-am", "Sư tử hống"),
  own("boss-nhat-thuc", "nhat-thuc", "Nhật thực"),
  own("boss-trung", "trung", "Trứng Niết Bàn", ground),
  own("boss-banh-rang", "banh-rang", "Phi luân liên hoàn"),
  own("boss-cau-loi", "dan-vien", "Lôi cầu hộ thân của boss", {
    options: { he: "am", kieu: "loi" },
  }),
  own("boss-loc", "loc", "Lốc cát"),
  own("boss-tuong", "tuong", "Thiết bích giáp công", facing),
  own("boss-xuc-tu", "xuc-tu", "Xúc tu quật", { ...facing, fromEdge: true }),
  own("boss-song", "manh-vong", "Tam trùng hải ba", { ...facing, options: { kieu: "song" } }),
  own("boss-bang-hoan", "manh-vong", "Băng hoàn", { options: { kieu: "bang" } }),

  // Đạn của thần thông trước đây dùng chung hình
  own("phi-kiem", "kiem-bay", "Ngự Kiếm Thuật đang bay", facing),
  own("kiem-quang", "kiem-bay", "Vạn Kiếm Quy Tông đang bay", {
    ...facing,
    options: { he: "kim", dai: 26, doi: 3 },
  }),
  own("kiem-khi", "kiem-khi", "Canh Kim Kiếm Khí đang bay", facing),
  own("bang-cham", "tien", "Huyền Băng Châm đang bay", facing),
  own("thuy-tien-bay", "tien", "Thủy Tiễn đang bay", { ...facing, options: { kieu: "nuoc" } }),
  own("phu-bao-pha", "phu", "Bạo Phá Phù đang bay"),
  own("phu-tin-hoa", "phu", "Tín Hỏa Phù đang bay", {
    options: { giay: ["#6e1410", "#d03020", "#ff7a50"], he: "quang" },
  }),
  own("phu-van", "phu", "Vạn Phù Oanh Thiên đang bay", { options: { so: 5, he: "hoa" } }),
  own("doc-dan-vien", "dan-vien", "Độc Đan đang bay"),
  own("bao-tu-nang", "dan-vien", "Bào Tử Phấn đang bay", {
    options: { he: "ngoc", kieu: "bao-tu" },
  }),
  own("giot-hu-cot", "dan-vien", "Hủ Cốt Thủy đang bay", { options: { he: "moc", kieu: "giot" } }),
  own("ho-lo-doc", "dan-vien", "Vạn Dặm Độc Vụ đang bay", {
    options: { he: "tho", kieu: "ho-lo" },
  }),
  own("so-doc", "dan-vien", "Vạn Độc Vực đang bay", { options: { he: "doc", kieu: "so" } }),
  own("cau-khoi", "dan-vien", "Mê Vụ Thuật đang bay", { options: { he: "am", kieu: "khoi" } }),
  own("tieu-duong", "dan-vien", "Cửu Dương Phần Thiên đang bay", {
    options: { he: "quang", kieu: "nhat" },
  }),
  own("dan-phao", "dan-vien", "Hỏa Thần Pháo đang bay", {
    ...facing,
    options: { he: "hoa", kieu: "phao" },
  }),
  own("cau-loi", "dan-vien", "Lôi Cầu đang bay", { options: { he: "loi", kieu: "loi" } }),
  own("la-phong", "la", "Lạc Diệp Phi Hoa"),
  own("la-bo-de", "la", "Vạn Diệp Bồ Đề", { options: { he: "quang", kieu: "bo-de" } }),

  // Trúng đích
  own("no-kiem-khi", "trung-dich", "Canh Kim Kiếm Khí trúng đích"),
  own("no-nuoc", "trung-dich", "Thủy Tiễn trúng đích", { options: { he: "thuy", kieu: "giot" } }),
  own("no-nhuoc-thuy", "trung-dich", "Nhược Thủy Thần Tiễn trúng đích", {
    options: { he: "tham", kieu: "loi" },
  }),
  own("no-la", "trung-dich", "Thanh Mộc Đạn trúng đích", { options: { he: "moc", kieu: "la" } }),
  own("no-xich", "trung-dich", "Xích Quang Đạn trúng đích", {
    options: { he: "huyet", kieu: "lua" },
  }),
  own("no-tinh", "trung-dich", "Huyễn Linh Tiễn trúng đích", {
    options: { he: "am", kieu: "sao" },
  }),
  own("no-tin-hoa", "phu-no", "Tín Hỏa Phù nổ", { options: { he: "hoa", ve: "quang", seed: 3 } }),
  own("no-phu", "phu-no", "Bạo Phá Phù nổ"),

  own("bang-lien", "bang-lien", "Băng Liên Thuật: sen băng"),
  own("hon-nguyen", "hon-nguyen", "Hỗn Nguyên Châu: xoáy hỗn độn quanh châu"),

  // Dung hợp: hình riêng, không chỉ đổi màu chiêu gốc
  own("van-phu", "phu-no", "Vạn Phù Oanh Thiên nổ", { options: { ve: "kim", so: 6, seed: 2 } }),
  own("chan-hoa", "sen-lua", "Tam Muội Chân Hỏa: hỏa liên ba tầng"),
  own("van-phat", "sen-lua", "Vạn Phật Kim Quang: kim liên", { options: { he: "quang" } }),
  own("van-doc", "doc-vuc", "Vạn Độc Vực"),
  own("tuyet-lien", "bang-lien", "Thiên Sơn Tuyết Liên: sen bốn tầng kèm hoa tuyết", {
    options: { tang: 4, seed: 2 },
  }),
  own("khai-thien", "hon-nguyen", "Khai Thiên Tích Địa: thiên địa tách đôi trong xoáy lớn", {
    options: { lon: true, seed: 2 },
  }),
  own("thi-huyet", "ma-trao", "Thị Huyết Ma Trảo"),
];

/** Chiêu bản mệnh của từng tu sĩ (signature-arts.ts). */
export const SIGNATURE_FX: readonly FxEntry[] = [
  own("that-tinh-kiem", "kiem-bay", "Thất Tinh Kiếm Trận: kiếm xoay quanh người", {
    ...facing,
    options: { he: "ngoc", dai: 28 },
  }),
  own("no-that-tinh", "trung-dich", "Thất Tinh Kiếm Trận trúng đích", { options: { he: "ngoc" } }),
  own("chu-tuoc-vu", "roi", "Chu Tước Hỏa Vũ", {
    ...ground,
    options: { he: "huyet", kieu: "long", seed: 3 },
  }),
  own("tran-nhac", "dap", "Trấn Nhạc Thần Quyền", {
    ...ground,
    options: { he: "xuong", kieu: "da", seed: 4 },
  }),
  own("no-tu-dien", "trung-dich", "Tử Điện Cuồng Long, chỗ sét nhảy tới", {
    options: { he: "am", kieu: "loi", seed: 2 },
  }),
  own("truy-hon-phu", "phu", "Truy Hồn Phù đang bay", {
    options: { giay: ["#2a0408", "#7a1018", "#c02830"], he: "quang" },
  }),
  own("no-truy-hon", "trung-dich", "Truy Hồn Phù trúng đích", {
    options: { he: "hoa", kieu: "chu" },
  }),
  own("bat-quai-tran", "dan-bat-quai", "Bát Quái Mê Trận", { options: { he: "tho" } }),
  own("bach-doc-chuong", "doc-vuc", "Bách Độc Chướng", { options: { he: "ngoc" } }),
  own("nhu-lai-chuong", "chuong", "Như Lai Thần Chưởng", ground),
  own("phe-huyet", "nguyet", "Phệ Huyết Trảm", { ...facing, options: { he: "huyet", span: 1.7 } }),
  own("thuong-lang", "song-du", "Thương Lãng Quyết", facing),
  own("cuc-han", "bang-hoan", "Cực Hàn Băng Hoàn", ground),
  own("thai-so-tinh", "dan-vien", "Thái Sơ Tinh Vẫn đang bay", {
    options: { he: "hon-don", kieu: "nhat" },
  }),
  own("no-thai-so", "dap", "Thái Sơ Tinh Vẫn nổ", {
    ...ground,
    options: { he: "hon-don", kieu: "sang", seed: 5 },
  }),
];

/** Thần thông của bí tịch vô cùng hiếm (rare-arts.ts). */
export const RARE_ART_FX: readonly FxEntry[] = [
  own("quang-kiem-roi", "roi", "Thiên Quang Kiếm Vũ", {
    ...ground,
    options: { he: "quang", kieu: "kiem" },
  }),
  own("quang-kiem", "kiem-bay", "Quang Minh Thần Kiếm đang bay", {
    ...facing,
    options: { he: "quang", dai: 24, doi: 2 },
  }),
  own("no-quang-kiem", "trung-dich", "Quang Minh Thần Kiếm trúng đích", {
    options: { he: "quang", kieu: "sao" },
  }),
  own("bach-lien", "bang-lien", "Tịnh Thế Bạch Liên", { options: { he: "quang", tang: 4 } }),
  own("quang-luan", "nguyet", "Vô Lượng Quang Luân", {
    options: { he: "quang", span: Math.PI * 2 },
  }),
  own("u-trao", "ma-trao", "Cửu U Ma Trảo", { options: { he: "am" } }),
  own("minh-ha", "doc-vuc", "Minh Hà Vực", { options: { he: "am" } }),
  own("hac-vu", "roi", "Hắc Vũ Thiên La", { ...ground, options: { he: "am", kieu: "long" } }),
  own("vinh-da", "loc", "Vĩnh Dạ Toàn Phong", { options: { he: "am" } }),
  own("hong-lien", "sen-lua", "Hỗn Độn Hồng Liên", { options: { he: "hon-don" } }),
  own("quy-nguyen-kiem", "kiem-bay", "Vạn Đạo Quy Nguyên đang bay", {
    ...facing,
    options: { he: "hon-don", dai: 26, doi: 3 },
  }),
  own("no-quy-nguyen", "trung-dich", "Vạn Đạo Quy Nguyên trúng đích", {
    options: { he: "hon-don", kieu: "sao" },
  }),
  own("hong-mong", "huyet-tran", "Hồng Mông Tạo Hóa Trận", { options: { he: "hon-don" } }),
];
