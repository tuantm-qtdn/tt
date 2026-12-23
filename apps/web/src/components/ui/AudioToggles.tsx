import { audio, useAudioSettings } from "../../audio/audio.ts";
import { Button } from "./Button.tsx";

/** Hai nút bật tắt nhạc và tiếng động, dùng ở trang Thêm và màn tạm dừng. */
export function AudioToggles() {
  const { music, sfx } = useAudioSettings();
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button aria-pressed={music} onClick={() => audio.set({ music: !music })}>
        Nhạc: {music ? "bật" : "tắt"}
      </Button>
      <Button aria-pressed={sfx} onClick={() => audio.set({ sfx: !sfx })}>
        Tiếng: {sfx ? "bật" : "tắt"}
      </Button>
    </div>
  );
}
