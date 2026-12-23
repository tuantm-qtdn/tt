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
];
