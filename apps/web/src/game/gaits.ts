/**
 * Dáng di chuyển của yêu thú. Bộ hình chỉ có một khung mỗi con nên chuyển động làm bằng cách
 * co giãn, nghiêng và nhấc hình quanh điểm chạm đất.
 */

export type Gait = "walk" | "hop" | "fly" | "slither" | "stomp";

/** Con nào không ghi thì đi bộ. */
const GAITS: Readonly<Record<Exclude<Gait, "walk">, readonly string[]>> = {
  hop: [
    "thach-thu",
    "van-duong",
    "khieu-chu",
    "nga-quy",
    "doc-thiem",
    "thiem-vuong",
    "nam-doc",
    "nam-mau",
    "cuong-thi",
    "hoa-linh",
  ],
  fly: [
    "muoi-yeu",
    "hoa-buc",
    "han-hon",
    "chien-hon",
    "phi-dau-lau",
    "lot-da-quy",
    "loi-cau",
    "hu-anh",
    "nhan-ma",
    "khong-gian-xoay",
    "anh-ma",
    "phe-hon",
    "phe-hon-vuong",
    "thien-nhan-ma",
    "u-minh-quy-hau",
    "doan-kiem-linh",
    "phi-kiem-linh",
    "phu-linh",
    "du-hon",
    "quy-dau",
    "cau-hon-su",
    "vu-nga",
    "vu-giao",
    "hoa-chau",
    "hoa-toan",
    "viem-ma",
    "phuong-hoang",
    "tinh-nhuc",
    "ta-tinh",
    "vo-hinh-ma",
    "bach-nhan",
    "gioi-phoc-gia",
    "quang-tinh",
    "quang-luan",
    "thanh-ve",
    "kim-duc-tuong",
    "luc-duc-quang-ton",
    "phi-nhan",
    "co-quan-mau",
    "ngan-long",
    "hai-mau",
    "xich-lan-ngu",
    "ngoc-diep",
    "linh-phong",
    "phong-hau",
    "cau-mang",
  ],
  slither: [
    "dang-xa",
    "thuy-xa",
    "dien-xa",
    "hoa-xa-nhan",
    "huyet-dia",
    "huyet-trung",
    "huyet-dia-vuong",
    "sa-tich",
    "hoa-xa-su",
    "hung-sa",
    "giao-nu-vuong",
    "loi-man-vuong",
  ],
  stomp: [
    "moc-yeu",
    "son-tinh",
    "thu-linh",
    "thanh-van-lao-thu",
    "bun-thi",
    "doc-long",
    "xich-diem-ma-vuong",
    "han-bang-cu-nhan",
    "bang-long",
    "minh-tuong",
    "huyet-hai-ma-vien",
    "loi-nhan",
    "kim-loi-nhan",
    "loi-long",
    "thach-ve",
    "loi-tuong",
    "tinh-the-ve",
    "kim-giap-ve",
    "kim-long",
    "thiet-khoi",
    "cu-thiet-khoi",
    "thiet-long",
    "thi-khoi",
    "cot-long",
    "moc-khoi",
    "dung-nham-quy",
    "hoa-cu-nhan",
    "thach-dung",
    "nhan-su",
    "hon-don-ma-than",
    "song-dien-dong",
    "than-nguu",
    "tu-thiet-khoi",
    "huyen-thiet-cu-than",
    "huyen-quy",
    "quy-khu-hai-ma",
    "thanh-ngoc-tuong",
    "doc-nhan-luc-si",
    "cu-linh-than",
    "khai-minh-thu",
  ],
};

const byId = new Map(
  (Object.keys(GAITS) as (keyof typeof GAITS)[]).flatMap((g) =>
    GAITS[g].map((id) => [id, g] as const),
  ),
);

export const gaitOf = (id: string): Gait => byId.get(id) ?? "walk";

/** Mọi mã có dáng riêng, để kiểm tra khớp dữ liệu. */
export const GAIT_IDS: readonly string[] = [...byId.keys()];

export interface Motion {
  /** Độ cao nhấc khỏi đất, pixel. */
  lift: number;
  sx: number;
  sy: number;
  /** Góc nghiêng, radian. */
  rot: number;
}

/** Ghi dáng tại thời điểm `t` vào `out`, không cấp phát. `phase` để các con không đi đều nhau. */
export function gaitAt(gait: Gait, t: number, phase: number, out: Motion): void {
  out.lift = 0;
  out.sx = 1;
  out.sy = 1;
  out.rot = 0;
  switch (gait) {
    case "walk": {
      const s = Math.sin(t * 9 + phase);
      out.lift = Math.abs(s) * 2;
      out.rot = s * 0.09;
      break;
    }
    case "hop": {
      // Nửa đầu lấy đà ngồi xuống, nửa sau bật lên.
      const k = (t * 1.6 + phase) % 1;
      if (k < 0.45) {
        const crouch = Math.sin((k / 0.45) * Math.PI) * 0.18;
        out.sx = 1 + crouch;
        out.sy = 1 - crouch;
      } else {
        const air = Math.sin(((k - 0.45) / 0.55) * Math.PI);
        out.lift = air * 9;
        out.sx = 1 - air * 0.1;
        out.sy = 1 + air * 0.12;
      }
      break;
    }
    case "fly":
      out.lift = 5 + Math.sin(t * 4 + phase) * 3;
      out.rot = Math.sin(t * 2.3 + phase) * 0.1;
      out.sy = 1 + Math.sin(t * 11 + phase) * 0.05;
      break;
    case "slither": {
      const s = Math.sin(t * 8 + phase);
      out.sx = 1 + s * 0.12;
      out.sy = 1 - s * 0.08;
      break;
    }
    case "stomp": {
      const s = Math.sin(t * 5 + phase);
      const land = Math.max(0, -Math.cos(t * 10 + phase * 2));
      out.lift = Math.abs(s) * 1.5;
      out.rot = s * 0.05;
      out.sx = 1 + land * 0.03;
      out.sy = 1 - land * 0.05;
      break;
    }
  }
}
