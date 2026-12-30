import { compactFx as fx } from "./attack-arts-fx.ts";
import type { FxEntry } from "./fx-manifest.ts";

/** Chuyển cảnh phủ kín màn; thời tiết là cảnh lặp 320×180. */
const wipe = (id: string, use: string, from = 0): FxEntry => ({
  key: id.slice(id.indexOf("/") + 1),
  id,
  use,
  seed: 1,
  fps: 15,
  ...(from > 0 ? { from } : {}),
});
const sky = (id: string, use: string, fps = 5): FxEntry => ({
  ...wipe(id, use),
  fps,
  compact: true,
});

/** Hiệu ứng của giao diện, chạy bằng component Fx chứ không qua Phaser. */
export const UI_FX: readonly FxEntry[] = [
  wipe("transitions/iris", "Vào trận hệ Mộc", 1.1),
  wipe("transitions/slash-wipe", "Vào trận hệ Kim", 0.7),
  wipe("transitions/pixel-dissolve", "Vào trận hệ Thủy", 1.1),
  wipe("transitions/burn-away", "Vào trận hệ Hỏa", 1.4),
  wipe("transitions/shatter-wipe", "Vào trận hệ Thổ", 1.2),
  wipe("transitions/glitch-wipe", "Vào Tâm Ma, Thử thách ngày", 0.9),
  wipe("transitions/blinds", "Vào Leo tháp", 0.9),
  wipe("transitions/star-iris", "Kết trận phá đảo"),
  wipe("transitions/crt-off", "Kết trận tử trận"),
  wipe("transitions/diamond-wipe", "Kết trận rút lui"),

  sky("weather/cherry-blossoms", "Thời tiết Thanh Vân Sơn, Kiến Mộc Thần Khư, Động phủ buổi sáng"),
  sky("weather/aurora", "Thời tiết Hỗn Độn Hải"),
  sky("weather/blizzard", "Thời tiết Hàn Băng Cốc"),
  sky("weather/clouds", "Thời tiết Thiên Kiếp Đài, Thiên Cơ Khôi Thành, Côn Luân Thiên Môn"),
  sky("weather/falling-leaves", "Thời tiết Cổ Chiến Trường, Động phủ buổi chiều"),
  sky("weather/fireflies", "Thời tiết Thái Hư Mê Lâm, Động phủ buổi tối"),
  sky("weather/fog", "Thời tiết Vạn Độc Trạch, Cửu U Minh Phủ"),
  sky("weather/god-rays", "Thời tiết Hỏa Diễm Sơn, Thái Cổ Sa Mạc, Động phủ lúc rạng sáng"),
  sky("weather/rain", "Thời tiết Huyết Hải", 8),
  sky("weather/shooting-stars", "Thời tiết Hư Không Loạn Lưu, Động phủ ban đêm"),
  sky("weather/snow", "Thời tiết Vạn Kiếm Trủng"),
  sky("weather/storm", "Thời tiết Lôi Vực", 8),

  fx("ui/countdown", "Đếm ngược vào trận", { to: 1.8 }),
  fx("ui/combo-counter", "Mốc diệt trăm yêu", { options: { count: 100, label: " " } }),
  // Chữ tiếng Việt do giao diện đặt lên, vì phông của pixelfx không có dấu.
  fx("ui/quest-complete", "Dải lụa tên tầng tháp", { options: { text: " " } }),
  fx("ui/achievement", "Nhận thành tựu", { options: { title: " ", text: " " } }),
  fx("ui/confetti", "Phá đảo, đột phá"),
  fx("ui/coin-collect", "Nhận linh thạch"),
  fx("pickups/coin-spin", "Linh thạch ở Bảo Các"),
  fx("pickups/xp-orb", "Tu vi nhận được ở màn tổng kết"),
  fx("pickups/gem-spin", "Phẩm chất cao ở Bảo Các"),
  fx("scifi/glitch", "Tâm ma"),
];
