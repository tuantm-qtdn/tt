/**
 * Giới mở khóa của từng công pháp: từ giới đó trở đi bí tịch mới rơi, kể cả trong rương Bảo Các.
 * Mỗi giới trộn đủ mức mạnh yếu, vì mở khóa theo đường đi chứ không theo mức mạnh; quyển mạnh chỉ
 * rơi hiếm hơn (`weight` trong TECHNIQUE_GRADES). Mỗi công pháp nằm ở đúng một giới.
 */
export const TECHNIQUES_BY_ZONE: Readonly<Record<string, readonly string[]>> = {
  // Giới đầu có đủ năm tâm pháp và một Công kích mỗi hệ, để linh căn nào cũng có đồ hợp.
  "thanh-van-son": [
    "canh-kim-quyet",
    "truong-xuan-cong",
    "thuong-thuy-kinh",
    "ly-hoa-chan-kinh",
    "hau-tho-quyet",
    "tram-nguyet-quyet",
    "van-moc-sinh-sat",
    "huyen-thuy-chan-quyet",
    "phan-thien-hoa-dien",
    "tran-son-an-phap",
    "kim-quang-don",
    "kim-cang-bat-hoai",
    "ly-hoa-kiem-tam",
  ],
  "van-doc-trach": [
    "bao-tu-quyet",
    "linh-xa-quyet",
    "doc-vu-quyet",
    "kim-phong-kiem-quyet",
    "phong-dang-bo",
    "khoi-moc-hoi-xuan",
  ],
  "hoa-diem-son": [
    "hoa-tien-quyet",
    "hoa-tuc-quyet",
    "hoa-long-quyet",
    "hoa-van-bo",
    "xich-diem-giap",
  ],
  "han-bang-coc": [
    "bang-truy-quyet",
    "bang-thuong-quyet",
    "bang-lang-quyet",
    "thuy-man-thien-ho",
    "dia-hanh-thuat",
  ],
  "co-chien-truong": [
    "xuyen-van-quyet",
    "loan-vu-quyet",
    "dai-nhat-quyet",
    "huyen-vu-chan-than",
    "bat-diet-kiem-y",
  ],
  "huyet-hai": ["thuy-cau-quyet", "thuy-long-quyet", "lang-ba-vi-bo", "hap-tinh-dai-phap"],
  "van-kiem-trung": ["truy-tinh-quyet", "toan-phong-quyet", "phat-quang-quyet"],
  "loi-vuc": [
    "lien-chau-quyet",
    "loi-cau-quyet",
    "hoa-hoan-quyet",
    "dan-loi-quyet",
    "dai-dia-tu-linh",
  ],
  "cuu-u-minh-phu": ["hu-cot-quyet", "u-minh-quyet", "bach-cot-quyet", "tham-uyen-quyet"],
  "hu-khong-loan-luu": ["cu-thach-quyet", "dia-tuyen-quyet", "han-khi-quyet", "hac-dong-quyet"],
  "thai-hu-me-lam": ["thanh-dang-quyet", "kinh-cuc-quyet", "long-quyen-quyet", "moc-linh-ho-than"],
  "phan-thien-co-tran": ["diem-xa-quyet", "yen-hoa-quyet", "cuu-duong-quyet"],
  "thien-kiep-dai": ["chan-son-quyet", "cuong-diep-quyet", "thien-thach-quyet"],
  "thai-co-sa-mac": ["tho-bao-quyet", "liet-dia-quyet", "dia-long-quyet", "quy-thu-quyet"],
  "hon-don-hai": ["hai-khieu-quyet", "bang-phong-quyet", "ma-dang-quyet"],
};
