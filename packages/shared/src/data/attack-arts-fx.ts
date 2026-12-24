import type { FxEntry } from "./fx-manifest.ts";

export type CompactExtra = Partial<Omit<FxEntry, "key" | "id" | "use" | "compact">>;

/** Khóa trùng tên hiệu ứng trong pixelfx, trừ khi cùng hình đổi màu. */
export const compactFx = (id: string, use: string, extra: CompactExtra = {}): FxEntry => ({
  key: id.slice(id.indexOf("/") + 1),
  id,
  use,
  seed: 1,
  compact: true,
  ...extra,
});
const fx = compactFx;
const ground = { grounded: true } as const;
const facing = { directional: true } as const;

/** Hiệu ứng của thần thông trong attack-arts.ts. Chiêu nổ dài thì cắt bớt khói tàn cho file nhẹ. */
export const ATTACK_ART_FX: readonly FxEntry[] = [
  // Kim
  fx("melee/sword-slash", "Trảm Nguyệt Đao", facing),
  fx("melee/dagger-flurry", "Loạn Vũ Phi Đao", facing),
  fx("impacts/crit-hit", "Loạn Vũ Phi Đao trúng đích"),
  fx("melee/spin-slash", "Toàn Phong Kiếm"),
  fx("impacts/parry", "Toàn Phong Kiếm trúng đích"),
  fx("melee/thrust", "Xuyên Vân Thương", facing),
  fx("projectiles/arrow", "Truy Tinh Tiễn đang bay", facing),
  fx("impacts/ricochet", "Truy Tinh Tiễn trúng đích"),
  fx("lightning/zap-hit", "Dẫn Lôi Thuật, chỗ sét nhảy tới"),
  fx("lightning/charge-up", "Dẫn Lôi Thuật tụ lôi", { from: 0.8, to: 2.4 }),
  fx("lightning/ball-lightning", "Lôi Cầu đang bay", { to: 1.5 }),
  fx("scifi/emp-blast", "Lôi Cầu nổ", { ...ground, from: 0.7, to: 2.4 }),
  fx("holy/smite", "Phật Quang Trừng Phạt", { ...ground, from: 0.5, to: 2.3 }),
  fx("holy/sunburst", "Đại Nhật Kim Luân", { to: 2 }),
  fx("holy/holy-pillar", "Đại Nhật Kim Luân lúc ra chiêu", { ...ground, from: 0.4, to: 2 }),

  // Mộc
  fx("nature/vine-whip", "Thanh Đằng Tiên", facing),
  fx("nature/spore-burst", "Bào Tử Phấn", { ...ground, from: 0.4, to: 2.2 }),
  fx("nature/acid-splash", "Hủ Cốt Thủy", { ...ground, to: 1.8 }),
  fx("nature/thorns", "Kinh Cức Lộ", { ...ground, ...facing }),
  fx("nature/leaf-storm", "Cuồng Phong Lạc Diệp"),
  fx("nature/poison-cloud", "Vạn Dặm Độc Vụ", { to: 2 }),
  fx("critters/snake", "Linh Xà triệu hồi", facing),
  fx("nature/tornado", "Thanh Phong Long Quyển", { ...ground }),
  fx("shadow/shadow-tendrils", "Thôn Thiên Ma Đằng", { ...ground, from: 0.2, to: 3 }),

  // Thủy
  fx("water/water-orb", "Thủy Cầu đang bay", { to: 1.5 }),
  fx("water/splash", "Thủy Cầu vỡ", { ...ground, to: 1.6 }),
  fx("ice/icicle-fall", "Băng Trùy Lạc", { ...ground, from: 0.5, to: 2.2 }),
  fx("ice/ice-lance", "Băng Thương đang bay", facing),
  fx("ice/snowflake-burst", "Băng Thương trúng đích", { from: 0.2, to: 1.8 }),
  fx("water/water-jet", "Thủy Long Ba", facing),
  fx("ice/frost-breath", "Hàn Khí Thổ Tức", facing),
  fx("water/geyser", "Địa Tuyền Phún", { ...ground, from: 1, to: 3.4 }),
  fx("water/wave-crash", "Hải Khiếu", { ...ground, ...facing, fromEdge: true, from: 0.6, to: 2.6 }),
  fx("ice/ice-spikes", "Băng Lăng Phá", { ...ground, ...facing, to: 2.3 }),
  fx("ice/frost-nova", "Băng Phong Thiên Lý", { ...ground, from: 0.5, to: 2.6 }),
  fx("water/whirlpool", "Thâm Uyên Tuyền Qua"),

  // Hỏa
  fx("projectiles/bullet-tracer", "Liên Châu Hỏa Phù đang bay", facing),
  fx("impacts/bullet-impact", "Liên Châu Hỏa Phù trúng đích"),
  fx("projectiles/rocket", "Hỏa Tiễn Phù đang bay", facing),
  fx("explosions/small-explosion", "Hỏa Tiễn Phù nổ", { ...ground, to: 1.6 }),
  fx("fire/fire-breath", "Hỏa Long Thổ Tức", facing),
  fx("fire/fire-ring", "Hỏa Hoàn", { ...ground, to: 2 }),
  fx("fire/flamethrower", "Diễm Xà Tiên", facing),
  fx("explosions/firework-burst", "Bách Hoa Yên Hỏa", { from: 0.8, to: 2.4 }),
  fx("fire/meteor", "Thiên Thạch Thuật", { ...ground, from: 0.5, to: 2.8 }),
  fx("fire/fire-tornado", "Hỏa Long Quyển", ground),
  fx("explosions/big-explosion", "Cửu Dương Phần Thiên", { ...ground, fps: 10, to: 2.2 }),

  // Thổ
  fx("nature/boulder", "Cự Thạch Thuật", { ...ground, ...facing, to: 1.8 }),
  fx("explosions/dirt-explosion", "Thổ Độn Bạo", { ...ground, to: 1.8 }),
  fx("melee/heavy-cleave", "Liệt Địa Trảm", { ...facing, to: 1.4 }),
  fx("melee/hammer-smash", "Chấn Sơn Chùy", { ...ground, to: 1.5 }),
  fx("nature/quake", "Địa Long Phiên Thân", { ...ground, to: 2 }),
  fx("shadow/dark-explosion", "U Minh Bạo", { ...ground, from: 0.3, to: 2.2 }),
  fx("shadow/grasping-hands", "Vạn Quỷ Phược", { ...ground, to: 3 }),
  fx("critters/flying-skull", "Bạch Cốt Linh"),
  fx("shadow/black-hole", "Hư Không Hắc Động", { to: 2 }),
];
