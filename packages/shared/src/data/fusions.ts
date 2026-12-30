import type { Fusion } from "./schema.ts";

/** Dung hợp (mục 1.8): thần thông cấp tối đa + bị động đi kèm, mở rương boss thì tiến hóa. */
export const FUSIONS: readonly Fusion[] = [
  { id: "van-kiem", skill: "ngu-kiem", passive: "kiem-tam", result: "van-kiem-quy-tong" },
  { id: "chan-hoa", skill: "hoa-cau", passive: "hoa-tam", result: "tam-muoi-chan-hoa" },
  {
    id: "huyen-loi",
    skill: "chuong-tam-loi",
    passive: "ngung-than",
    result: "cuu-thien-huyen-loi",
  },
  { id: "ba-the", skill: "ba-the-quyen", passive: "kim-than", result: "ban-co-ba-the" },
  { id: "thien-ho", skill: "trieu-linh-ho", passive: "phan-anh", result: "cuu-vi-thien-ho" },
  { id: "doc-vuc", skill: "doc-dan", passive: "tri-cuu", result: "van-doc-vuc" },
  { id: "van-phu", skill: "bao-pha-phu", passive: "co-duyen", result: "van-phu-oanh-thien" },
  { id: "thon-linh", skill: "khon-sat-tran", passive: "tu-linh", result: "thon-linh-dai-tran" },
  { id: "van-phat", skill: "kim-cang-trao", passive: "linh-hai", result: "van-phat-kim-quang" },
  { id: "thi-huyet", skill: "huyet-anh-trao", passive: "truong-sinh", result: "thi-huyet-ma-trao" },
  { id: "nhuoc-thuy", skill: "thuy-tien", passive: "than-hanh", result: "nhuoc-thuy-than-tien" },
  { id: "bo-de", skill: "lac-diep", passive: "ngo-tinh", result: "van-diep-bo-de" },
  { id: "tuyet-lien", skill: "bang-lien", passive: "ngung-than", result: "thien-son-tuyet-lien" },
  { id: "khai-thien", skill: "hon-nguyen-chau", passive: "tri-cuu", result: "khai-thien-tich-dia" },
];
