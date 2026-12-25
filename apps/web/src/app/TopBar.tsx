import { GAME_DATA, meridianPoints, REALMS } from "@tt/shared";
import { useState } from "react";
import { Link, matchPath, useLocation } from "react-router";
import type { Player } from "../api/game.tsx";
import { DoiTuSi } from "../components/ui/DoiTuSi.tsx";
import { CharacterIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { backPath } from "./back.ts";
import { useSelectedRow } from "./selected-character.ts";

const CURRENCIES = [
  ["linh-thach", "Linh thạch"],
  ["tinh-thiet", "Tinh thiết"],
] as const;

/** Số gọn cho thanh trên: 9.999, 12,4K, 3,1M. Làm tròn xuống để không hiện nhiều hơn số đang có. */
export function shortNumber(n: number): string {
  const cut = (v: number) => (Math.floor(v * 10) / 10).toLocaleString("vi-VN");
  if (n >= 1e6) return `${cut(n / 1e6)}M`;
  if (n >= 1e4) return `${cut(n / 1e3)}K`;
  return Math.floor(n).toLocaleString("vi-VN");
}

/** Có tu sĩ nào còn điểm kinh mạch chưa dùng. */
export const hasMeridianPoints = (player: Player): boolean =>
  player.characters.some(
    (c) => c.unlocked && meridianPoints(c.id, c.masteryExp, c.meridians, GAME_DATA) > 0,
  );

/** Màn phụ đã gộp nút quay lại và tên màn lên thanh trên, để dành chỗ cho nội dung. */
const SUB_TITLES: Readonly<Record<string, string>> = {
  "/them/luyen-dan": "Luyện đan",
  "/them/bao-cac": "Bảo Các",
  "/them/linh-sung": "Linh sủng",
  "/them/linh-mach": "Linh mạch",
  "/them/dao-chung": "Đạo chủng",
  "/them/thanh-tuu": "Thành tựu",
  "/them/ky-luc": "Kỷ lục",
  "/them/nhat-ky": "Nhật ký",
};

/**
 * Thanh trên mọi màn: tu sĩ đang chọn (bấm để đổi) hoặc tên màn phụ, rồi tới tiền. Ngộ đạo chỉ tiêu ở
 * Công pháp nên hiện ở đó, chừa chỗ cho tên cảnh giới.
 */
export function TopBar({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  const { pathname, state } = useLocation();
  const [picking, setPicking] = useState(false);
  const vein = matchPath("/tu-si/:id/kinh-mach", pathname)?.params.id;
  const outfit = matchPath("/tu-si/:id/ngoai-trang", pathname) !== null;
  const sub = vein ? "Kinh mạch" : outfit ? "Ngoại trang" : SUB_TITLES[pathname];
  // Linh mạch và Ngoại trang chỉ tiêu linh thạch: hiện một loại tiền, đủ số để so với giá.
  const exact = pathname === "/them/linh-mach" || outfit;
  return (
    <header className="flex shrink-0 items-center gap-2 bg-bar px-3 pb-2 pt-[max(8px,var(--mep-tren))] shadow-[inset_0_-2px_var(--color-line)]">
      {sub ? (
        <>
          <Link
            to={vein || outfit ? "/tu-si" : backPath(state)}
            aria-label="Quay lại"
            className="px-btn grid size-10 shrink-0 place-items-center bg-panel pb-1 text-3xl leading-none text-text no-underline"
          >
            ‹
          </Link>
          <h1 className="m-0 min-w-0 flex-1 truncate text-2xl font-normal leading-none text-gold">
            {sub}
          </h1>
        </>
      ) : (
        <button
          type="button"
          aria-label="Đổi tu sĩ"
          aria-haspopup="dialog"
          onClick={() => setPicking(true)}
          className="flex min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left leading-none text-text"
        >
          <span className="px-frame relative grid size-10 shrink-0 place-items-center bg-panel-2 [--px-c:var(--color-gold)]">
            <CharacterIcon character={me.id} />
            <span
              aria-hidden
              className="absolute -bottom-1 -right-1 grid size-4 place-items-center bg-gold text-base leading-none text-[#2b1d05]"
            >
              ⇄
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xl leading-none text-gold">
              {GAME_DATA.characters.find((c) => c.id === me.id)?.name}
            </span>
            <span className="block truncate text-base leading-none text-muted">
              {REALMS[me.realmLevel]?.name}
            </span>
          </span>
        </button>
      )}
      {vein ? <MeridianPoints player={player} id={vein} /> : null}
      {(vein ? [] : CURRENCIES.slice(0, exact ? 1 : undefined)).map(([code, name]) => {
        const n = player.currencies[code] ?? 0;
        return (
          <span
            key={code}
            title={`${name}: ${n.toLocaleString("vi-VN")}`}
            className="px-inset flex h-7 shrink-0 items-center gap-1 px-1 text-lg"
          >
            <SmallIcon icon={code} label={name} />
            {exact ? n.toLocaleString("vi-VN") : shortNumber(n)}
          </span>
        );
      })}
      <DoiTuSi player={player} open={picking} onClose={() => setPicking(false)} />
    </header>
  );
}

/** Kinh mạch mở bằng điểm thông thạo nên thanh trên hiện điểm thay cho tiền. */
function MeridianPoints({ player, id }: { player: Player; id: string }) {
  const row = player.characters.find((c) => c.id === id);
  if (!row) return null;
  return (
    <span className="px-inset flex h-7 shrink-0 items-center gap-1.5 px-2 text-lg">
      <span className="text-muted">Điểm</span>
      <span className="text-gold">
        {meridianPoints(id, row.masteryExp, row.meridians, GAME_DATA)}
      </span>
    </span>
  );
}
