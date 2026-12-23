import { Link } from "react-router";
import { claimableTiers } from "@tt/shared";
import { usePlayer } from "../api/game.tsx";
import { AudioToggles } from "../components/ui/AudioToggles.tsx";

const ITEMS: readonly { to: string | null; name: string; desc: string }[] = [
  {
    to: "/huong-dan",
    name: "Hướng dẫn chơi",
    desc: "Cách đánh, công thức dung hợp, đột phá, trang bị, các giới.",
  },
  {
    to: "/them/luyen-dan",
    name: "Luyện đan",
    desc: "Luyện tu vi đan, đột phá đan, buff đan từ thảo dược.",
  },
  {
    to: "/them/linh-mach",
    name: "Linh mạch",
    desc: "Cây nâng cấp dùng chung cho mọi tu sĩ, mua bằng linh thạch.",
  },
  {
    to: "/them/thanh-tuu",
    name: "Thành tựu",
    desc: "Đạt mốc để nhận linh thạch, ngộ đạo, tinh thiết.",
  },
  {
    to: "/them/ky-luc",
    name: "Kỷ lục",
    desc: "Kỷ lục cá nhân theo giới, chế độ và tu sĩ.",
  },
  {
    to: "/them/nhat-ky",
    name: "Nhật ký",
    desc: "Đột phá, đồ hiếm, kỷ lục mới và mọi việc đã làm.",
  },
  {
    to: "/them/cai-dat",
    name: "Cài đặt",
    desc: "Sao lưu, khôi phục, xuất/nhập save, âm thanh.",
  },
];

/** Tab Thêm (mục 2.7): các màn phụ. */
export function ThemPage() {
  const ready = claimableTiers(usePlayer()?.achievements ?? []);
  return (
    <div className="flex flex-col gap-3 p-4">
      <h1 className="m-0 text-3xl text-gold">Thêm</h1>
      {ITEMS.map((it) =>
        it.to ? (
          <Link
            key={it.name}
            to={it.to}
            className="px-frame block bg-panel p-3 text-text no-underline"
          >
            <span className="block text-2xl text-gold">
              {it.name}
              {it.to === "/them/thanh-tuu" && ready > 0 ? (
                <span className="ml-2 bg-gold px-2 text-lg text-ink">{ready} thưởng</span>
              ) : null}
            </span>
            <span className="text-lg text-muted">{it.desc}</span>
          </Link>
        ) : (
          <div key={it.name} className="px-frame bg-panel p-3 opacity-50" aria-disabled>
            <span className="block text-2xl">{it.name}</span>
            <span className="text-lg text-muted">{it.desc}</span>
          </div>
        ),
      )}
      <h2 className="m-0 text-2xl">Âm thanh</h2>
      <AudioToggles />
    </div>
  );
}
