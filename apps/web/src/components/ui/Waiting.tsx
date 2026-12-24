import { useEffect, useState } from "react";

/** Mạng bình thường xong trong chừng này; lâu hơn thì gần như chắc là máy chủ đang ngủ. */
const SLOW_SEC = 3;

/** Dòng chờ tải hồ sơ. Lâu bất thường thì nói rõ máy chủ đang thức dậy, kèm số giây đã chờ. */
export function Waiting({ text }: { text: string }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const from = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  if (sec < SLOW_SEC) return <p className="m-0 p-5 text-muted">{text}</p>;
  return (
    <div className="grid h-full place-items-center p-5">
      <div className="px-frame flex w-full max-w-xs flex-col gap-2 bg-panel p-4 text-center text-lg">
        <p role="status" className="m-0 text-2xl text-gold">
          Máy chủ đang thức dậy
        </p>
        <p className="m-0">
          Lâu không có ai chơi thì máy chủ ngủ. Thường mất khoảng một phút, game sẽ tự mở.
        </p>
        <p className="m-0 text-muted">Đã chờ {sec} giây</p>
      </div>
    </div>
  );
}
