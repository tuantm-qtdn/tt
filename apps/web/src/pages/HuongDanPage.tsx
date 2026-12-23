import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { usePlayer } from "../api/game.tsx";
import { Card } from "../components/ui/Card.tsx";
import { GUIDE, GuideSections } from "./huong-dan-noi-dung.tsx";

/** Hướng dẫn chơi. /huong-dan#dung-hop mở thẳng một mục. */
export function HuongDanPage() {
  const id = useLocation().hash.slice(1);
  const openId = GUIDE.some((s) => s.id === id) ? id : "bat-dau";
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [id]);
  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="m-0 text-3xl text-gold">
        <Link to="/" className="text-muted no-underline" aria-label="Về Động phủ">
          ‹{" "}
        </Link>
        Hướng dẫn chơi
      </h1>
      <GuideSections key={openId} sections={GUIDE} openId={openId} />
    </div>
  );
}

/** Thẻ chào ở Động phủ, chỉ hiện khi chưa đánh trận nào. */
export function HuongDanCard() {
  const player = usePlayer();
  if (!player || player.zones.length > 0 || player.activeRun) return null;
  return (
    <Card className="flex flex-col gap-2 text-lg">
      <p className="m-0 text-2xl text-gold">Mới nhập môn?</p>
      <p className="m-0">
        Vào trận, chạm giữ và kéo để di chuyển, thần thông tự đánh. Nhặt linh khí để lên cấp, sống
        hết giờ rồi hạ boss.
      </p>
      <Link
        to="/huong-dan"
        className="px-frame flex min-h-11 items-center justify-center bg-panel-2 text-xl text-text no-underline"
      >
        Xem hướng dẫn chơi
      </Link>
    </Card>
  );
}
