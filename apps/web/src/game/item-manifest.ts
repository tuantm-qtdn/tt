/**
 * Hình vật phẩm 32×32 tự vẽ, mỗi món một file trong `apps/web/art/tu-ve/vat-pham/<khóa>.png`.
 * `pnpm bake:sprites` xếp chúng theo đúng thứ tự ở đây thành một lưới (icon-sheets.ts).
 * Trang bị dùng khóa trùng mã mẫu trong shared/data/equipment, nên thêm mẫu mới thì thêm hình ở đây.
 */
export interface ItemArt {
  readonly key: string;
  readonly name: string;
}

export const ITEM_GROUPS: readonly {
  readonly id: string;
  readonly name: string;
  readonly items: readonly ItemArt[];
}[] = [
  {
    id: "weapon",
    name: "Vũ khí",
    items: [
      { key: "bich-thuy-phien", name: "Bích Thủy Phiến" },
      { key: "thiet-kiem", name: "Thiết Kiếm" },
      { key: "thanh-phong-kiem", name: "Thanh Phong kiếm" },
      { key: "xich-tieu-kiem", name: "Xích Tiêu Kiếm" },
      { key: "huyen-bang-kiem", name: "Huyền Băng kiếm" },
      { key: "thanh-phong-dao", name: "Thanh Phong Đao" },
      { key: "huyet-dao", name: "Huyết đao" },
      { key: "bach-lap-thuong", name: "Bạch Lạp thương" },
      { key: "long-lan-thuong", name: "Long Lân thương" },
      { key: "bach-vu-phien", name: "Bạch Vũ phiến" },
      { key: "truc-mang-phien", name: "Trúc Mặc phiến" },
      { key: "truy-tinh-cung", name: "Truy Tinh cung" },
      { key: "linh-moc-truong", name: "Linh Mộc Trượng" },
      { key: "hoa-linh-truong", name: "Hỏa Linh trượng" },
    ],
  },
  {
    id: "head",
    name: "Đạo quan",
    items: [
      { key: "thanh-van-quan", name: "Thanh Vân Quan" },
      { key: "bach-ngoc-tram", name: "Bạch Ngọc Trâm" },
      { key: "truc-lap", name: "Trúc Lạp" },
      { key: "bach-sa-lap", name: "Bạch Sa Lạp" },
      { key: "dao-quan", name: "Hỗn Nguyên Quan" },
      { key: "ngan-quan", name: "Ngân quan" },
      { key: "tu-kim-quan", name: "Tử Kim Quan" },
      { key: "ngoc-tram", name: "Đào Hoa Trâm" },
      { key: "bang-lien-tram", name: "Băng Liên trâm" },
    ],
  },
  {
    id: "body",
    name: "Đạo bào",
    items: [
      { key: "hac-van-bao", name: "Hắc Vân Bào" },
      { key: "ngu-sac-y", name: "Ngũ Sắc Y" },
      { key: "bo-y", name: "Bố y" },
      { key: "thanh-bao", name: "Thanh bào" },
      { key: "bach-bao", name: "Bạch bào" },
      { key: "huyen-bao", name: "Huyền bào" },
      { key: "tu-ha-bao", name: "Tử Hà bào" },
      { key: "thiet-giap-bao", name: "Thiết Giáp Bào" },
      { key: "long-lan-giap", name: "Long Lân giáp" },
    ],
  },
  {
    id: "hands",
    name: "Hộ thủ",
    items: [
      { key: "ho-trao-thu", name: "Hổ Trảo Thủ" },
      { key: "thanh-dang-thu", name: "Thanh Đằng Thủ" },
      { key: "bi-ho-thu", name: "Bì hộ thủ" },
      { key: "thiet-quyen-sao", name: "Thiết Quyền Sáo" },
      { key: "hoa-van-ho-thu", name: "Hỏa Vân hộ thủ" },
      { key: "kim-hoan", name: "Kim hoàn" },
      { key: "ngoc-hoan", name: "Ngọc hoàn" },
    ],
  },
  {
    id: "belt",
    name: "Yêu đai",
    items: [
      { key: "tu-linh-dai", name: "Tụ Linh Đái" },
      { key: "ho-than-dai", name: "Hộ Thân Đai" },
      { key: "ngoc-khau-dai", name: "Ngọc Khấu Đai" },
      { key: "bo-dai", name: "Bố đai" },
      { key: "ngoc-dai", name: "Ngọc đai" },
      { key: "huyen-dai", name: "Huyền đai" },
      { key: "kim-lan-dai", name: "Kim Lân đai" },
    ],
  },
  {
    id: "feet",
    name: "Hài",
    items: [
      { key: "thao-hai", name: "Thảo Hài" },
      { key: "bo-hai", name: "Bố hài" },
      { key: "dap-van-hai", name: "Đạp Vân Hài" },
      { key: "truy-phong-ngoa", name: "Truy Phong Ngoa" },
      { key: "liet-hoa-hai", name: "Liệt Hỏa hài" },
    ],
  },
  {
    id: "jade",
    name: "Ngọc bội",
    items: [
      { key: "am-duong-boi", name: "Âm Dương Bội" },
      { key: "phuc-loc-boi", name: "Phúc Lộc Bội" },
      { key: "thanh-ngoc", name: "Thanh ngọc bội" },
      { key: "huyet-ngoc", name: "Huyết ngọc bội" },
      { key: "bach-ngoc", name: "Bạch Ngọc Bội" },
      { key: "linh-xa-boi", name: "Linh Xà Bội" },
      { key: "tu-tinh-boi", name: "Tử Tinh bội" },
    ],
  },
  {
    id: "ring",
    name: "Giới chỉ",
    items: [
      { key: "thiet-ban-chi", name: "Thiết Ban Chỉ" },
      { key: "long-van-gioi", name: "Long Văn Giới" },
      { key: "dong-gioi", name: "Đồng giới" },
      { key: "huyet-ngoc-gioi", name: "Huyết Ngọc Giới" },
      { key: "bang-phach-gioi", name: "Băng Phách giới" },
      { key: "tu-loi-gioi", name: "Tử Lôi giới" },
    ],
  },
  {
    id: "necklace",
    name: "Hạng liên",
    items: [
      { key: "ho-tam-kinh", name: "Hộ Tâm Kính" },
      { key: "lang-nha-lien", name: "Lang Nha Liên" },
      { key: "bo-de-chau", name: "Bồ Đề Châu" },
      { key: "ngoc-chau-lien", name: "Ngọc châu liên" },
      { key: "lam-tinh-lien", name: "Lam Tinh liên" },
      { key: "huyet-tam-lien", name: "Huyết Tâm liên" },
    ],
  },
  {
    id: "artifact",
    name: "Pháp bảo",
    items: [
      { key: "phi-kiem-hap", name: "Phi Kiếm Hạp" },
      { key: "loi-cong-an", name: "Lôi Công Ấn" },
      { key: "hong-lo", name: "Hồng Lô" },
      { key: "tu-kim-ho-lo", name: "Tử Kim Hồ Lô" },
      { key: "thanh-bi-ho-lo", name: "Thanh Bì hồ lô" },
      { key: "kim-chung", name: "Kim chung" },
      { key: "chieu-yeu-kinh", name: "Chiếu Yêu Kính" },
      { key: "linh-lung-thap", name: "Linh Lung Tháp" },
      { key: "phien-thien-an", name: "Phiên Thiên Ấn" },
      { key: "ngu-hanh-ky", name: "Triệu Linh Kỳ" },
    ],
  },
  {
    id: "pill",
    name: "Đan và lò",
    items: [
      { key: "tu-vi-dan", name: "Tu vi đan" },
      { key: "truc-co-dan", name: "Trúc Cơ đan" },
      { key: "hoi-phuc-dan", name: "Hồi phục đan" },
      { key: "buff-dan", name: "Cuồng Bạo đan" },
      { key: "tay-tuy-dan", name: "Tẩy Tủy đan" },
      { key: "dan-binh", name: "Đan bình" },
      { key: "dong-lo", name: "Đồng lô" },
      { key: "tu-kim-lo", name: "Tử Kim lô" },
    ],
  },
  {
    id: "herb",
    name: "Linh dược",
    items: [
      { key: "linh-chi", name: "Linh chi" },
      { key: "tu-chi", name: "Tử chi" },
      { key: "nhan-sam", name: "Nhân sâm" },
      { key: "hoa-lien", name: "Hỏa liên" },
      { key: "tuyet-lien", name: "Tuyết liên" },
      { key: "thanh-linh-thao", name: "Thanh Linh thảo" },
      { key: "kim-ngan-hoa", name: "Kim Tinh hoa" },
      { key: "loi-am-thao", name: "Lôi Âm thảo" },
      { key: "chu-qua", name: "Chu quả" },
      { key: "ngoc-truc", name: "Ngọc trúc" },
    ],
  },
  {
    id: "material",
    name: "Khoáng và tiền",
    items: [
      { key: "linh-thach-ha", name: "Linh thạch" },
      { key: "linh-thach-trung", name: "Trung phẩm linh thạch" },
      { key: "linh-thach-thuong", name: "Thượng phẩm linh thạch" },
      { key: "tinh-thiet", name: "Tinh thiết" },
      { key: "xich-dong", name: "Xích đồng" },
      { key: "kim-khoang", name: "Kim khoáng" },
      { key: "huyet-khoang", name: "Huyết khoáng" },
      { key: "bang-tinh", name: "Băng tinh" },
      { key: "hoa-tinh", name: "Hỏa tinh" },
    ],
  },
  {
    id: "book",
    name: "Sách và phù",
    items: [
      { key: "cong-phap-lam", name: "Công pháp" },
      { key: "cong-phap-hong", name: "Bí tịch" },
      { key: "cong-phap-tim", name: "Tàn quyển" },
      { key: "ngoc-gian", name: "Ngọc giản" },
      { key: "dan-phuong", name: "Đan phương" },
      { key: "hoang-phu", name: "Hoàng phù" },
      { key: "huyet-phu", name: "Huyết phù" },
      { key: "loi-phu", name: "Lôi phù" },
    ],
  },
  {
    id: "chest",
    name: "Rương Bảo Các",
    items: [
      { key: "ruong-duoc", name: "Rương dược" },
      { key: "ruong-bi-tich", name: "Rương bí tịch" },
      { key: "ruong-trang-bi", name: "Rương trang bị" },
      { key: "ruong-linh-thu", name: "Rương linh thú" },
      { key: "trung-linh-thu", name: "Trứng linh thú" },
    ],
  },
  {
    id: "menu",
    name: "Lối tắt",
    items: [
      { key: "cup-vang", name: "Cúp vàng" },
      { key: "banh-rang", name: "Bánh răng" },
    ],
  },
];

export const ITEM_ARTS: readonly ItemArt[] = ITEM_GROUPS.flatMap((g) => g.items);
