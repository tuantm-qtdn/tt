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

  // Pháp bảo dạng ấn
  own("son-an", "son-an", "Hậu Thổ Trấn Sơn: ấn núi giáng xuống", ground),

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

  own("khon-sat", "khon-sat", "Khốn Sát Trận: trận siết theo nhịp sát thương", {
    beat: true,
    fps: 16,
  }),

  // Dung hợp: hình riêng, không chỉ đổi màu chiêu gốc
  own("van-phu", "phu-no", "Vạn Phù Oanh Thiên nổ", { options: { ve: "kim", so: 6, seed: 2 } }),
  own("chan-hoa", "sen-lua", "Tam Muội Chân Hỏa: hỏa liên ba tầng"),
  own("van-phat", "kim-lien", "Vạn Phật Kim Quang: kim liên trải dưới chân", {
    steady: true,
    fps: 8,
  }),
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
  own("that-tinh-kiem", "sao-kiem", "Thất Tinh Kiếm Trận: kiếm sao xoay quanh người", facing),
  own("no-that-tinh", "bac-dau", "Thất Tinh Kiếm Trận trúng đích: chòm Bắc Đẩu"),
  own("chu-tuoc-vu", "chu-tuoc", "Chu Tước Hỏa Vũ: chim lửa bổ xuống", ground),
  own("tran-nhac", "nui-quyen", "Trấn Nhạc Thần Quyền: nắm đấm đá", ground),
  own("no-tu-dien", "long-dien", "Tử Điện Cuồng Long: đầu rồng cắn chỗ sét nhảy tới", ground),
  own("truy-hon-phu", "phu-hon", "Truy Hồn Phù đang bay: oan hồn dán phù", facing),
  own("no-truy-hon", "hon-hoa", "Truy Hồn Phù trúng đích: hồn hỏa", ground),
  own("bat-quai-tran", "me-tran", "Bát Quái Mê Trận: tám cột đá", ground),
  own("bach-doc-chuong", "doc-xa", "Bách Độc Chướng: hai rắn khói"),
  own("no-thanh-loan", "loan-vu", "Triệu Thanh Loan mổ: lông vũ"),
  own("nhu-lai-chuong", "chuong", "Như Lai Thần Chưởng", ground),
  own("phe-huyet", "huyet-nhan", "Phệ Huyết Trảm: huyết đao", {
    ...facing,
    ...ground,
  }),
  own("thuong-lang", "song-du", "Thương Lãng Quyết", facing),
  own("cuc-han", "bang-hoan", "Cực Hàn Băng Hoàn", ground),
  own("thai-so-tinh", "tinh-cau", "Thái Sơ Tinh Vẫn đang bay", facing),
  own("no-thai-so", "tinh-van", "Thái Sơ Tinh Vẫn nổ: tinh vân"),
];

/** Chiêu riêng của từng pháp bảo (artifact-arts.ts), vẽ đúng hình món đồ. */
export const ARTIFACT_FX: readonly FxEntry[] = [
  own("mo-hap", "hap-kiem", "Vạn Kiếm Xuất Hạp: hạp kiếm mở trên đầu"),
  own("kiem-xuat-hap", "kiem-hap", "Vạn Kiếm Xuất Hạp đang bay", facing),
  own("no-kiem-hap", "trung-dich", "Vạn Kiếm Xuất Hạp trúng đích", {
    options: { he: "thep", kieu: "sao" },
  }),
  own("ngu-loi-an", "ngu-loi", "Ngũ Lôi Ấn: năm đạo sét từ đáy ấn", ground),
  own("lo-hoa", "lo-hoa", "Lô Hỏa Thuần Thanh: lò nghiêng phun lửa xanh", facing),
  own("thu-yeu", "thu-yeu", "Hồ Lô Thu Yêu: khí độc cuốn vào hồ lô"),
  own("chieu-yeu", "chieu-yeu", "Chiếu Yêu Thần Quang: gương rọi luồng sáng", facing),
  own("thap-tran", "thap-tran", "Linh Lung Trấn Yêu: tháp úp xuống", ground),
  own("phien-thien", "phien-thien", "Phiên Thiên Phúc Địa: ấn lật úp nện đất", ground),
  own("phat-ky", "trieu-ky", "Linh Hồ Nhiễu Thân: phất cờ triệu linh"),
  own("linh-ho-chay", "linh-ho", "Linh Hồ Nhiễu Thân: linh hồ chạy quanh người", facing),
  own("no-linh-ho", "ho-trao", "Linh Hồ Nhiễu Thân trúng đích: linh hồ cắn"),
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
