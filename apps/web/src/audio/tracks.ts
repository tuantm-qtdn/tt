/** File nằm ở `public/audio`; nguồn và giấy phép ghi trong `CREDITS.md` cùng thư mục. */
export const MUSIC = {
  "dong-phu": { file: "nhac-dong-phu.mp3", loop: true },
  tran: { file: "nhac-tran.mp3", loop: true },
  boss: { file: "nhac-boss.mp3", loop: true },
  thang: { file: "nhac-thang.mp3", loop: false },
  thua: { file: "nhac-thua.mp3", loop: false },
} as const;
export type MusicKey = keyof typeof MUSIC;

/** `gap`: khoảng cách tối thiểu giữa hai lần phát, giây. `vary`: đổi nhẹ cao độ mỗi lần. */
export const SFX = {
  nut: { file: "nut.mp3", gap: 0.05, vary: false },
  trung: { file: "trung.mp3", gap: 0.09, vary: true },
  "chi-mang": { file: "chi-mang.mp3", gap: 0.18, vary: true },
  "linh-khi": { file: "linh-khi.mp3", gap: 0.08, vary: true },
  "nhat-do": { file: "nhat-do.mp3", gap: 0.1, vary: false },
  "len-cap": { file: "len-cap.mp3", gap: 0.2, vary: false },
  "bi-thuong": { file: "bi-thuong.mp3", gap: 0.4, vary: true },
  "boss-ra": { file: "boss-ra.mp3", gap: 1, vary: false },
} as const;
export type SfxKey = keyof typeof SFX;
