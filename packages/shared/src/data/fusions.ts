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
];
