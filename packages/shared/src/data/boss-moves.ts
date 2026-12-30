import type { BossMoveId } from "./schema.ts";

interface BossMoveInfo {
  readonly name: string;
  /** Cách né, hiện trong hướng dẫn. */
  readonly hint: string;
}

/**
 * Đòn riêng của boss. Hình dạng, thời gian và cách chạy nằm ở apps/web/src/game/sim/boss-moves.ts;
 * ở đây chỉ có tên và cách né.
 */
export const BOSS_MOVES: Readonly<Record<BossMoveId, BossMoveInfo>> = {
  "re-dam": { name: "Rễ đâm", hint: "rễ mọc thành hàng về phía bạn, né ngang" },
  "mam-cay": { name: "Mầm hồi xuân", hint: "diệt ba mầm cây đang hồi máu cho boss" },
  "phun-doc": { name: "Phun độc", hint: "tránh hình quạt trước mặt và vũng độc để lại" },
  "xoay-doc": { name: "Độc vụ xoay", hint: "chạy theo chiều xoay hoặc ra xa" },
  "lao-lua": { name: "Viêm xung", hint: "né ngang khi boss lao tới, tránh vệt lửa" },
  "chu-thap": { name: "Hỏa trụ chữ thập", hint: "đứng vào góc trống" },
  "gai-bang": { name: "Gai băng", hint: "lách giữa các gai, trúng thì bị chậm" },
  "vong-bang": { name: "Băng hoàn", hint: "thoát qua khe hở của vòng băng" },
  "chem-nua-vong": { name: "Bán nguyệt trảm", hint: "vòng ra sau lưng boss" },
  "quan-hon": { name: "Quân hồn xung phong", hint: "đứng vào khoảng trống giữa hai hàng" },
  "nhay-bo": { name: "Tam liên bổ", hint: "di chuyển liên tục, boss nhảy ba lần" },
  "vong-mau": { name: "Huyết giới", hint: "ra khỏi vòng máu, ở trong thì boss hồi máu" },
  "vong-kiem": { name: "Hồi toàn kiếm", hint: "kiếm bay ra rồi thu về, né cả hai lượt" },
  "ban-co": { name: "Kiếm vũ bàn cờ", hint: "đứng vào ô trống, rồi đổi ô" },
  "dan-loi": { name: "Dẫn lôi", hint: "dụ sét vào bầy yêu thú rồi chạy ra" },
  "loi-cau": { name: "Lôi cầu", hint: "tránh các quả cầu xoay quanh boss" },
  "long-xuong": { name: "Lồng xương", hint: "chạy qua khe trước khi lồng nổ" },
  "quy-hoi": { name: "Quy hồn", hint: "boss đứng dậy một lần khi hết máu" },
  "sau-lung": { name: "Quỷ bộ", hint: "boss hiện ra sau lưng rồi nổ, chạy ra xa" },
  "phan-than": { name: "Phân thân", hint: "hai bóng giả tan khi trúng đòn, tìm thân thật" },
  "lan-suong": { name: "Vụ ẩn", hint: "rời khỏi vòng nơi boss sắp trồi lên" },
  "quat-duoi": { name: "Quật đuôi", hint: "ra xa boss, sương dày thêm vài giây" },
  "long-lua": { name: "Hỏa vũ", hint: "tránh những chiếc lông sắp nổ" },
  "niet-ban": { name: "Niết Bàn", hint: "dồn sát thương phá trứng trong 6 giây" },
  "kim-quang": { name: "Kim quang quét", hint: "chạy theo chiều quét của tia sáng" },
  "cuu-loi": { name: "Cửu thiên lôi", hint: "chạy liên tục, đạo thứ chín to nhất" },
  "sat-hong": { name: "Sư tử hống", hint: "ra xa để khỏi bị đẩy văng" },
  "loc-cat": { name: "Lốc cát", hint: "tránh các cơn lốc chạy khắp sân" },
  "hut-loi": { name: "Hỗn Độn hấp", hint: "chạy ngược hướng hút trước khi nổ" },
  "muon-chieu": { name: "Vạn pháp quy nhất", hint: "mượn tuyệt chiêu của một boss khác" },
  "nhat-thuc": { name: "Nhật thực", hint: "chạy vào sát boss, cả vòng ngoài đều cháy" },
  "luc-duc": { name: "Lục Dực quang luân", hint: "chạy theo chiều quay, đứng giữa hai tia" },
  "phi-luan": { name: "Phi luân liên hoàn", hint: "né ngang từng bánh răng bay tới" },
  "ep-tuong": { name: "Thiết bích giáp công", hint: "chui qua khe của hai bức tường đang ép lại" },
  "xuc-tu": { name: "Xúc tu quật", hint: "chạy liên tục, đừng đứng trên vệt đỏ" },
  "la-dao": { name: "Lạc diệp phi đao", hint: "lá bay vòng cung, lách qua khe giữa hai lá" },
  "tu-quy": {
    name: "Tứ quý luân hồi",
    hint: "đòn đổi theo mùa: rễ mùa Xuân, lửa mùa Hạ, lá mùa Thu, băng mùa Đông",
  },
  "cuu-thu": { name: "Cửu thủ thổ tức", hint: "đứng giữa hai luồng, rồi dời sang khe kế bên" },
  "ap-mon": { name: "Thiên Môn áp đỉnh", hint: "chạy vào làn trống duy nhất trước khi cổng sập" },
  "hai-ba": { name: "Tam trùng hải ba", hint: "lách qua khe hở của từng vòng sóng" },
};

/** Đòn từ pha 2 và tuyệt chiêu pha 3 của boss giới 2 trở đi, theo thứ tự giới (giới 1 ở bosses.ts). */
export const BOSS_SPECIALS: Readonly<Record<string, readonly [BossMoveId, BossMoveId]>> = {
  "doc-long": ["phun-doc", "xoay-doc"],
  "xich-diem-ma-vuong": ["lao-lua", "chu-thap"],
  "bang-long": ["gai-bang", "vong-bang"],
  "minh-tuong": ["chem-nua-vong", "quan-hon"],
  "huyet-hai-ma-vien": ["nhay-bo", "vong-mau"],
  "thiet-long": ["vong-kiem", "ban-co"],
  "loi-long": ["dan-loi", "loi-cau"],
  "cot-long": ["long-xuong", "quy-hoi"],
  "u-minh-quy-hau": ["sau-lung", "phan-than"],
  "vu-giao": ["lan-suong", "quat-duoi"],
  "phuong-hoang": ["long-lua", "niet-ban"],
  "luc-duc-quang-ton": ["nhat-thuc", "luc-duc"],
  "kim-long": ["kim-quang", "cuu-loi"],
  "nhan-su": ["sat-hong", "loc-cat"],
  "ngan-long": ["phi-luan", "ep-tuong"],
  "quy-khu-hai-ma": ["xuc-tu", "hai-ba"],
  "hon-don-ma-than": ["hut-loi", "muon-chieu"],
  "cau-mang": ["la-dao", "tu-quy"],
  "khai-minh-thu": ["cuu-thu", "ap-mon"],
};
