import { PROC_ART_FX } from "./proc-arts-fx.ts";
import { ATTACK_ART_FX } from "./attack-arts-fx.ts";
import { UI_FX } from "./ui-fx.ts";
import { WORLD_FX } from "./world-fx.ts";

/**
 * Danh sách hiệu ứng pixelfx được xuất thành sprite sheet (tài liệu thiết kế, mục 5).
 * `pnpm bake:fx` đọc file này và ghi ra apps/web/public/fx/<key>.png + <key>.json.
 * Đổi `options` (palette, text...) rồi bake lại là có màu mới, không cần sửa code game.
 */
export interface FxEntry {
  /** Tên file và khóa animation trong Phaser. */
  key: string;
  /** Id hiệu ứng trong pixelfx: <nhóm>/<tên>. */
  id: string;
  /** Dùng ở đâu trong game. */
  use: string;
  /** Hạt giống cố định để bake lại ra đúng từng byte. */
  seed: number;
  /** Số khung mỗi giây khi bake; thấp hơn thì sprite sheet nhẹ hơn. Mặc định theo hiệu ứng. */
  fps?: number;
  /** Chỉ lấy khung từ giây `from` đến giây `to`: bỏ phần dạo đầu và phần tàn để file nhẹ. */
  from?: number;
  to?: number;
  /** Đặt điểm chạm đất của hiệu ứng vào vị trí đòn (cột lửa, sét); bỏ trống là đặt tâm khung. */
  grounded?: boolean;
  /**
   * Gói gọn: 12 khung mỗi giây, cắt phần trống quanh hình, bỏ quầng sáng quá mờ. File ghi thêm `reach`,
   * số pixel từ điểm đặt tới mép hình, để trận phóng đúng bán kính đòn.
   */
  compact?: boolean;
  /** Hình vẽ hướng sang phải, trong trận xoay theo hướng đánh. */
  directional?: boolean;
  /** Đặt điểm gốc ở mép trái hình thay vì chỗ tu sĩ đứng. Chỉ cho hình hướng sang phải. */
  fromEdge?: boolean;
  /** Ghi đè options mặc định của hiệu ứng. */
  options?: Readonly<Record<string, unknown>>;
}

export const FX_MANIFEST: readonly FxEntry[] = [
  { key: "hit-spark", id: "impacts/hit-spark", use: "Đòn đánh trúng", seed: 1 },
  { key: "poof", id: "spawn/poof", use: "Yêu thú xuất hiện, biến mất", seed: 1 },
  { key: "level-up", id: "ui/level-up", use: "Lên cấp trong trận", seed: 1 },
  {
    key: "lightning-strike",
    id: "lightning/lightning-strike",
    use: "Thần thông Lôi kích, sét Lôi Vực, lôi kiếp",
    seed: 1,
    grounded: true,
  },
  { key: "potion", id: "pickups/potion", use: "Đan dược rơi ra", seed: 1 },
  { key: "chest-open", id: "pickups/chest-open", use: "Mở rương bí cảnh", seed: 1 },

  // T08: hiệu ứng thần thông (bảng mục 5.3). Bake 15 đến 20 khung mỗi giây cho nhẹ.
  {
    key: "hit-spark-kim",
    id: "impacts/hit-spark",
    use: "Ngự Kiếm Thuật trúng đích (bảng màu kim loại)",
    seed: 1,
    options: { palette: ["#0c0e14", "#2e3648", "#6e7a90", "#9aa6ba", "#d0d8e6", "#ffffff"] },
  },
  {
    key: "fire-burst",
    id: "explosions/plasma-explosion",
    use: "Hỏa Cầu Thuật, Bạo Phá Phù nổ",
    seed: 1,
    fps: 20,
    options: {
      palette: ["#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a"],
      accent: ["#3d1012", "#a8301a", "#ff8a2a", "#ffc46a", "#fff8d6"],
    },
  },
  { key: "claw-swipe", id: "melee/claw-swipe", use: "Huyết Ảnh Trảo", seed: 1, fps: 20 },
  { key: "blunt-hit", id: "impacts/blunt-hit", use: "Bá Thể Quyền", seed: 1, fps: 20 },
  {
    key: "rune-circle",
    id: "arcane/rune-circle",
    use: "Khốn Sát Trận (bảng màu đất)",
    seed: 1,
    fps: 15,
    grounded: true,
    options: {
      palette: ["#140e0a", "#2a1e14", "#47321e", "#69492a", "#8e6638", "#b88a52", "#dcb47c"],
    },
  },
  {
    key: "toxic-puddle",
    id: "nature/toxic-puddle",
    use: "Độc Đan, vũng độc",
    seed: 1,
    fps: 15,
    grounded: true,
  },
  { key: "divine-shield", id: "holy/divine-shield", use: "Kim Cang Tráo", seed: 1, fps: 15 },
  {
    key: "wisp",
    id: "critters/wisp",
    use: "Triệu Linh Hồ (tạm, chưa có con cáo)",
    seed: 1,
    fps: 15,
  },

  // Hiệu ứng riêng cho thần thông công pháp, dung hợp và cơ chế của giới (T28).
  {
    key: "hit-spark-bang",
    id: "impacts/hit-spark",
    use: "Thủy Tiễn, Huyền Băng Châm trúng đích",
    seed: 2,
    options: { palette: ["#0b2036", "#1d4f7c", "#3f8fc4", "#7cc8ee", "#c8ecff", "#ffffff"] },
  },
  {
    key: "kiem-tran",
    id: "melee/double-slash",
    use: "Vạn Kiếm Quy Tông trúng đích",
    seed: 1,
    fps: 20,
    options: { palette: ["#3a2a08", "#8a6a1c", "#d9b35c", "#f3d98b", "#fff6d6", "#ffffff"] },
  },
  {
    key: "re-cay",
    id: "nature/root-snare",
    use: "Thanh Mộc Trường Xuân",
    seed: 1,
    fps: 15,
    to: 2,
    grounded: true,
  },
  {
    key: "cot-lua",
    id: "fire/flame-pillar",
    use: "Liệt Diễm Phần Thiên",
    seed: 1,
    fps: 15,
    from: 0.4,
    to: 2.9,
    grounded: true,
  },
  {
    key: "gai-da",
    id: "nature/earth-spike",
    use: "Hậu Thổ Trấn Sơn",
    seed: 1,
    fps: 15,
    from: 0.2,
    to: 2.4,
    grounded: true,
  },
  {
    key: "chan-hoa",
    id: "explosions/plasma-explosion",
    use: "Tam Muội Chân Hỏa",
    seed: 2,
    fps: 20,
    options: {
      palette: ["#120a2e", "#2c1670", "#4b2bb8", "#6f5af0", "#7fa8ff", "#b9e0ff", "#ffffff"],
      accent: ["#2a1258", "#6b2fc0", "#b06cff", "#e0b8ff", "#fff4ff"],
    },
  },
  {
    key: "huyen-loi",
    id: "lightning/thunderclap",
    use: "Cửu Thiên Huyền Lôi",
    seed: 1,
    fps: 20,
    to: 1.3,
    grounded: true,
  },
  {
    key: "dia-chan",
    id: "impacts/ground-slam",
    use: "Bàn Cổ Bá Thể",
    seed: 1,
    fps: 15,
    to: 1.6,
    grounded: true,
  },
  {
    key: "van-doc",
    id: "nature/toxic-puddle",
    use: "Vạn Độc Vực",
    seed: 2,
    fps: 12,
    grounded: true,
    options: { palette: ["#160a24", "#34145a", "#5f2596", "#9340cf", "#c77bf2", "#f0c8ff"] },
  },
  {
    key: "van-phu",
    id: "explosions/plasma-explosion",
    use: "Vạn Phù Oanh Thiên",
    seed: 3,
    fps: 20,
    options: {
      palette: ["#2a1204", "#6b2c08", "#b8560e", "#e8902a", "#f8c04a", "#ffe58a", "#ffffff"],
      accent: ["#4a0c10", "#a01c1c", "#e2401f", "#ff8a4a", "#fff0c0"],
    },
  },
  {
    key: "thon-linh",
    id: "water/whirlpool",
    use: "Thôn Linh Đại Trận",
    seed: 1,
    compact: true,
    options: {
      palette: [
        "#140e0a",
        "#33220f",
        "#5c3f1a",
        "#8e6638",
        "#c2913f",
        "#e8c25a",
        "#c8f0b0",
        "#ffffff",
      ],
    },
  },
  {
    key: "van-phat",
    id: "holy/sunburst",
    use: "Vạn Phật Kim Quang",
    seed: 2,
    compact: true,
    to: 1,
  },
  {
    key: "thi-huyet",
    id: "melee/claw-swipe",
    use: "Thị Huyết Ma Trảo",
    seed: 2,
    fps: 20,
    options: {
      palette: [
        "#1a0410",
        "#3d0720",
        "#6e0c30",
        "#a5123c",
        "#dc2348",
        "#ff5a6e",
        "#ffb0b8",
        "#ffffff",
      ],
    },
  },
  {
    key: "nhuoc-thuy-tien",
    id: "projectiles/arrow",
    use: "Nhược Thủy Thần Tiễn đang bay",
    seed: 1,
    compact: true,
    directional: true,
    options: {
      palette: ["#0d3350", "#1f6f9e", "#55b8e0", "#e4fbff"],
      wood: ["#0d3350", "#1f6f9e", "#55b8e0", "#e4fbff"],
      steel: ["#1f6f9e", "#55b8e0", "#b9ecff", "#ffffff"],
    },
  },
  {
    key: "hon-day",
    id: "spawn/soul-rise",
    use: "Tàn binh hồi sinh ở Cổ Chiến Trường",
    seed: 1,
    fps: 15,
    from: 0.2,
    to: 2.4,
    grounded: true,
  },
  {
    key: "khe-khong-gian",
    id: "arcane/portal",
    use: "Khe không gian ở Hư Không Loạn Lưu",
    seed: 1,
    fps: 12,
    grounded: true,
  },

  // Thần thông của công pháp Công kích.
  ...ATTACK_ART_FX,
  ...PROC_ART_FX,
  ...WORLD_FX,
  ...UI_FX,
];
