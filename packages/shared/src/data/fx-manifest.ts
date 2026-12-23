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
  /** Ghi đè options mặc định của hiệu ứng. */
  options?: Readonly<Record<string, unknown>>;
}

export const FX_MANIFEST: readonly FxEntry[] = [
  { key: "xp-orb", id: "pickups/xp-orb", use: "Linh thạch rơi ra trong trận", seed: 1 },
  { key: "hit-spark", id: "impacts/hit-spark", use: "Đòn đánh trúng", seed: 1 },
  { key: "poof", id: "spawn/poof", use: "Yêu thú xuất hiện, biến mất", seed: 1 },
  // Số bake sẵn chỉ để xem thử; trong trận số sát thương sẽ vẽ bằng chữ của Phaser.
  { key: "damage-number", id: "ui/damage-number", use: "Số sát thương (mẫu)", seed: 1 },
  { key: "crit-number", id: "ui/crit-number", use: "Bạo kích (mẫu)", seed: 1 },
  { key: "level-up", id: "ui/level-up", use: "Lên cấp trong trận", seed: 1 },
  { key: "fireball", id: "fire/fireball", use: "Thần thông Hỏa cầu", seed: 1 },
  {
    key: "fireball-linh",
    id: "fire/fireball",
    use: "Linh hỏa: cùng hiệu ứng, đổi bảng màu",
    seed: 1,
    options: {
      palette: [
        "#0b1f17",
        "#0f3b2c",
        "#14604a",
        "#1f8a68",
        "#2fb489",
        "#4fd1a1",
        "#8fe8c6",
        "#d2fbeb",
        "#ffffff",
      ],
    },
  },
  {
    key: "lightning-strike",
    id: "lightning/lightning-strike",
    use: "Thần thông Lôi kích",
    seed: 1,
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
    options: {
      palette: ["#140e0a", "#2a1e14", "#47321e", "#69492a", "#8e6638", "#b88a52", "#dcb47c"],
    },
  },
  { key: "toxic-puddle", id: "nature/toxic-puddle", use: "Độc Đan, vũng độc", seed: 1, fps: 15 },
  { key: "divine-shield", id: "holy/divine-shield", use: "Kim Cang Tráo", seed: 1, fps: 15 },
  {
    key: "wisp",
    id: "critters/wisp",
    use: "Triệu Linh Hồ (tạm, chưa có con cáo)",
    seed: 1,
    fps: 15,
  },
];
