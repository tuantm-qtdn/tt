import { compactFx as fx } from "./attack-arts-fx.ts";
import type { FxEntry } from "./fx-manifest.ts";

const ground = { grounded: true } as const;

/** Hiệu ứng trong trận không phải đòn đánh: trạng thái, xuất hiện, chết, vật phẩm, cảnh vật. */
export const WORLD_FX: readonly FxEntry[] = [
  // Trạng thái của yêu thú
  fx("status/burning", "Yêu thú đang cháy", ground),
  fx("status/poisoned", "Yêu thú trúng độc", ground),
  fx("status/bleeding", "Yêu thú chảy máu", ground),
  fx("status/slowed", "Yêu thú bị chậm", ground),
  fx("status/frozen", "Yêu thú bị đóng băng", ground),
  fx("status/stunned", "Yêu thú choáng", ground),
  fx("status/petrified", "Yêu thú hóa đá", { ...ground, from: 0.7, to: 2 }),
  fx("status/sleep", "Yêu thú ngủ", ground),
  fx("status/confused", "Yêu thú lạc hướng", ground),
  fx("status/cursed", "Yêu thú trúng chú", ground),
  fx("status/charmed", "Yêu thú bị mê hoặc", ground),

  // Xuất hiện và chết
  fx("spawn/respawn-beam", "Tu sĩ vào trận", { ...ground, from: 0.2, to: 2 }),
  fx("spawn/spawn-portal", "Tinh anh xuất hiện", { ...ground, from: 0.9, to: 2.7 }),
  fx("spawn/egg-hatch", "Tinh anh ở giới hệ Mộc nở từ trứng", { ...ground, from: 1.5 }),
  fx("spawn/summon-rise", "Boss xuất hiện", { ...ground, from: 0.8, to: 4.2 }),
  fx("spawn/shatter-death", "Tinh anh chết", { ...ground, from: 1.1, to: 2.9 }),
  fx("spawn/dissolve-burn", "Tinh anh chết cháy", { ...ground, from: 0.7, to: 2.6 }),
  fx("spawn/disintegrate", "Boss chết, tu sĩ ngã xuống", { ...ground, from: 0.5, to: 2.6 }),
  fx("spawn/coin-drop", "Tinh anh và boss rơi linh thạch", { ...ground, to: 2.4 }),
  fx("impacts/impact-frame", "Khoảnh khắc hạ boss"),
  fx("impacts/hit-flash", "Tu sĩ trúng đòn nặng", { to: 0.3 }),
  fx("explosions/firework-rocket", "Pháo mừng hạ boss", ground),

  // Số thật do trận tự vẽ, nên bỏ chữ mẫu của hiệu ứng và chỉ giữ phần nổ phía sau.
  fx("ui/damage-number", "Sau số bạo kích", { to: 0.5, options: { text: " " } }),
  fx("ui/crit-number", "Sau số bạo kích lúc đánh boss", { options: { text: " ", label: " " } }),
  fx("fire/fireball", "Hỏa Cầu Thuật đang bay", { directional: true }),

  // Báo hiệu quanh tu sĩ và yêu thú
  fx("ui/exclamation", "Boss sắp ra đòn", ground),
  fx("ui/heart-lost", "Tu sĩ mất máu", { from: 0.3 }),
  fx("ui/health-bar-hit", "Tu sĩ sắp cạn máu"),

  // Vật phẩm trên đất
  fx("pickups/heart-pickup", "Trên đan hồi máu", ground),
  fx("pickups/crystal-shard", "Quanh Tụ Linh Phù", ground),
  fx("pickups/power-star", "Quanh Bạo Phá Phù", ground),
  fx("pickups/key-glint", "Trên rương", ground),
  fx("pickups/loot-beam", "Cột sáng rương boss", ground),

  // Linh đàn
  fx("scifi/hologram", "Linh đàn đang chờ", ground),
  fx("scifi/scanner", "Thần thức dò xét khi boss xuất hiện", { ...ground, from: 0.4, to: 1.75 }),
  fx("scifi/laser-grid", "Linh đàn: diệt yêu thú", ground),
  fx("scifi/tractor-beam", "Linh đàn: đứng trong vòng", ground),
  fx("holy/blessing", "Phúc lành linh đàn", ground),

  // Cảnh vật động từng giới
  fx("critters/bird", "Chim bay ngang"),
  fx("critters/butterfly", "Bướm"),
  fx("fire/torch", "Đuốc", ground),
  fx("fire/brazier", "Lư lửa", ground),
  fx("fire/campfire", "Lửa trại", ground),
  fx("fire/candle", "Nến", ground),
  fx("water/fountain", "Suối phun", ground),
  fx("water/drip", "Nước nhỏ giọt", ground),
  fx("lightning/plasma-ball", "Cầu lôi", ground),
];
