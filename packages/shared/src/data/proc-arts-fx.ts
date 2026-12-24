import { type CompactExtra, compactFx } from "./attack-arts-fx.ts";

const ground = { grounded: true } as const;
const fx = (id: string, use: string, extra: CompactExtra = {}) => compactFx(id, use, extra);

/** Hiệu ứng của công pháp tự kích hoạt trong proc-arts.ts. */
export const PROC_ART_FX = [
  // Tâm pháp
  fx("arcane/star-fall", "Thái Bạch Tinh Kinh", ground),
  fx("holy/halo", "Kim Đan Dưỡng Khí", { to: 2 }),
  fx("nature/healing-bloom", "Vạn Vật Hồi Sinh Kinh", { ...ground, to: 2.4 }),
  fx("holy/heal-aoe", "Thanh Đế Trường Sinh Quyết", { ...ground, to: 2.4 }),
  fx("ice/ice-crystal", "Huyền Băng Tâm Kinh", { ...ground, to: 2 }),
  fx("arcane/mana-burst", "Thái Âm Luyện Thần", { to: 2 }),
  fx("fire/spirit-flame", "Tam Dương Chân Kinh", { ...ground, to: 2 }),
  fx("holy/resurrection", "Phượng Hoàng Niết Bàn Kinh", { ...ground, from: 0.6, to: 3.4 }),
  fx("spawn/soul-rise", "Hoàng Tuyền Quỷ Điển", { ...ground, to: 2 }),
  fx("arcane/magic-circle-cast", "Hỗn Nguyên Nhất Khí", { ...ground, from: 0.6, to: 3 }),

  // Thân pháp
  fx("arcane/blink-out", "Thuấn Quang Thiểm, chỗ đi", { ...ground, to: 1.2 }),
  fx("arcane/blink-in", "Thuấn Quang Thiểm, chỗ tới", { ...ground, to: 1.2 }),
  fx("lightning/thunderclap", "Lôi Ảnh Bộ", { ...ground, to: 1.6 }),
  fx("holy/feather-burst", "Phi Vũ Bộ", { to: 1.6 }),
  fx("status/haste", "Du Long Thân Pháp", { ...ground, to: 1.5 }),
  fx("ice/ice-shatter", "Đạp Tuyết Vô Ngân", { ...ground, to: 1.6 }),
  fx("scifi/warp-out", "Thủy Kính Phân Thân, chỗ đi", { ...ground, to: 1.4 }),
  fx("scifi/warp-in", "Thủy Kính Phân Thân, chỗ tới", { ...ground, to: 1.6 }),
  fx("explosions/barrel-explosion", "Liệt Hỏa Phong Luân", { ...ground, to: 1.6 }),
  fx("scifi/jetpack", "Đằng Hỏa Thuật", { ...ground, to: 1.5 }),
  fx("arcane/portal", "Súc Địa Thành Thốn, chỗ đi", { ...ground, to: 1.5 }),
  fx("scifi/teleporter-pad", "Súc Địa Thành Thốn, chỗ tới", { ...ground, to: 1.8 }),
  fx("impacts/heavy-landing", "Thái Sơn Bộ", { ...ground, to: 1.5 }),

  // Hộ thể
  fx("scifi/force-field", "Kim Chung Tráo", ground),
  fx("explosions/plasma-explosion", "Thiên Lôi Hộ Giáp", { to: 1.8 }),
  fx("holy/heal", "Bách Thảo Hồi Xuân Giáp", { ...ground, to: 2 }),
  fx("nature/root-snare", "Triền Đằng Giáp", { ...ground, to: 2 }),
  fx("ice/freeze", "Huyền Băng Thuẫn", { ...ground, to: 2.2 }),
  fx("impacts/shield-block", "Thiên Thủy Bích", { to: 1.5 }),
  fx("explosions/grenade", "Bạo Viêm Giáp", { ...ground, from: 0.6, to: 2 }),
  fx("shadow/eclipse", "Nhật Thực Hộ Thân", { to: 2.4 }),
  fx("impacts/ground-slam", "Bất Động Như Sơn", { ...ground, to: 1.6 }),
  fx("scifi/energy-core", "Kim Đẩu Hộ Thể", ground),

  // Bí thuật
  fx("moves/holy-smite", "Thiên Phạt Chú", { ...ground, from: 0.6, to: 2.4 }),
  fx("arcane/time-stop", "Ngưng Thời Quyết", { to: 3 }),
  fx("shadow/soul-drain", "Nhiếp Hồn Đại Pháp", { to: 2 }),
  fx("pickups/collect-burst", "Thanh Phong Chú", { to: 1.4 }),
  fx("ice/blizzard-vortex", "Bão Tuyết Thiên Lai", { ...ground, to: 2.2 }),
  fx("lightning/storm-cloud", "Vân Vũ Lôi Chú", { ...ground, to: 2.4 }),
  fx("status/rage", "Cuồng Huyết Thuật", ground),
  fx("explosions/nuke", "Diệt Thế Thiên Hỏa", { ...ground, fps: 8, from: 0.8, to: 4.6 }),
  fx("shadow/necro-skulls", "Vạn Linh Tế", { ...ground, to: 2.2 }),
  fx("arcane/spell-charge", "Tụ Linh Pháp Trận", { to: 2.2 }),
];
