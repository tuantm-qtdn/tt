import { useEffect, useState } from "react";
import { homeStyle } from "./Screen.tsx";
import { CharacterIcon } from "./SheetIcon.tsx";

/** Mạng bình thường xong trong chừng này; lâu hơn thì gần như chắc là máy chủ đang ngủ. */
const SLOW_SEC = 3;

/** Màn chờ tải hồ sơ. Lâu bất thường thì nói rõ máy chủ đang thức dậy, kèm số giây đã chờ. */
export function Waiting({ text }: { text: string }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const from = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const slow = sec >= SLOW_SEC;
  return (
    <div
      className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center"
      style={homeStyle("kiem-tu", 9, "0a0d14b3")}
    >
      <p className="m-0 text-[64px] leading-none text-gold [text-shadow:4px_4px_0_#0a0d14]">
        Tu Tiên
      </p>
      <CharacterIcon character="kiem-tu" zoom={3} />
      <p role="status" className="m-0 text-2xl leading-tight">
        {slow ? "Máy chủ đang thức dậy" : text}
      </p>
      {slow ? (
        <p className="m-0 max-w-xs text-lg leading-tight text-muted">
          Lâu không có ai chơi thì máy chủ ngủ. Thường mất khoảng một phút, game sẽ tự mở. Đã chờ{" "}
          {sec} giây.
        </p>
      ) : null}
    </div>
  );
}
