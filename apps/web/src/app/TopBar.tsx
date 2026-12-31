import { GAME_DATA, meridianPoints, REALMS } from "@tt/shared";
import { useState } from "react";
import { Link, matchPath, useLocation } from "react-router";
import type { Player } from "../api/game.tsx";
import { DoiTuSi } from "../components/ui/DoiTuSi.tsx";
import { CharacterIcon, SmallIcon } from "../components/ui/SheetIcon.tsx";
import { backPath, backTo } from "./back.ts";
import { shortNumber } from "./short-number.ts";
import { useSelectedRow } from "./selected-character.ts";

type Coin = "linh-thach" | "tinh-thiet" | "ngo-dao" | "thap-an";
const COIN_NAME: Readonly<Record<Coin, string>> = {
  "linh-thach": "Linh thạch",
  "tinh-thiet": "Tinh thiết",
  "ngo-dao": "Ngộ đạo",
  "thap-an": "Tháp ấn",
};
const BOTH: readonly Coin[] = ["linh-thach", "tinh-thiet"];

interface Sub {
  readonly title: string;
  /** Loại tiền màn này tiêu; bỏ trống thì không hiện. */
  readonly coins?: readonly Coin[];
  /** Mục trong Hướng dẫn mà nút ? mở ra. */
  readonly help?: string;
}

/** Màn phụ: nút quay lại và tên màn nằm ở thanh trên, thanh tab ẩn đi, chỉ hiện đúng loại tiền cần. */
const SUBS: Readonly<Record<string, Sub>> = {
  "/vao-tran": { title: "Vào trận", coins: ["linh-thach"], help: "che-do" },
  "/huong-dan": { title: "Hướng dẫn" },
  "/them/luyen-dan": { title: "Luyện đan", coins: ["linh-thach"], help: "luyen-dan" },
  "/them/bao-cac": { title: "Bảo Các", coins: ["linh-thach"], help: "trang-bi" },
  "/them/linh-sung": { title: "Linh sủng", coins: ["linh-thach"], help: "linh-sung" },
  "/them/linh-mach": { title: "Linh mạch", coins: ["linh-thach"], help: "manh-len" },
  "/them/thap-do": { title: "Tháp đồ", coins: ["thap-an"], help: "che-do" },
  "/them/dao-chung": { title: "Đạo chủng", help: "canh-gioi" },
  "/them/thanh-tuu": { title: "Thành tựu", help: "manh-len" },
  "/them/xep-hang": { title: "Xếp hạng", help: "che-do" },
  "/them/ky-luc": { title: "Xếp hạng", help: "che-do" },
  "/them/nhat-ky": { title: "Nhật ký" },
  "/them/cai-dat": { title: "Cài đặt" },
};

/** Màn phụ đang mở, null nếu là một trong bốn tab chính. */
export function subOf(pathname: string): (Sub & { readonly vein?: string }) | null {
  const vein = matchPath("/tu-si/:id/kinh-mach", pathname)?.params.id;
  if (vein) return { title: "Kinh mạch", vein, help: "manh-len" };
  if (matchPath("/tu-si/:id/ngoai-trang", pathname))
    return { title: "Ngoại trang", coins: ["linh-thach"], help: "manh-len" };
  return SUBS[pathname] ?? null;
}

/**
 * Thanh trên mọi màn: tu sĩ đang chọn (bấm để đổi) hoặc tên màn phụ, rồi tới tiền. Ngộ đạo chỉ tiêu ở
 * Công pháp nên hiện ở đó.
 */
export function TopBar({ player }: { player: Player }) {
  const me = useSelectedRow(player);
  const { pathname, state } = useLocation();
  const [picking, setPicking] = useState(false);
  const sub = subOf(pathname);
  const vein = sub?.vein;
  const coins = sub ? (sub.coins ?? []) : pathname === "/cong-phap" ? ["ngo-dao" as const] : BOTH;
  return (
    <header className="flex shrink-0 items-center gap-2 bg-bar px-3 pb-2 pt-[max(8px,var(--mep-tren))] shadow-[inset_0_-2px_var(--color-line)]">
      {sub ? (
        <>
          <Link
            to={pathname.startsWith("/tu-si/") ? "/tu-si" : backPath(state)}
            aria-label="Quay lại"
            className="px-btn grid size-10 shrink-0 place-items-center bg-panel pb-1 text-3xl leading-none text-text no-underline"
          >
            ‹
          </Link>
          <h1 className="m-0 min-w-0 truncate text-2xl font-normal leading-none text-gold">
            {sub.title}
          </h1>
          {sub.help ? (
            <Link
              to={`/huong-dan#${sub.help}`}
              state={backTo(pathname)}
              aria-label={`Giải thích ${sub.title}`}
              className="relative grid size-11 shrink-0 place-items-center text-xl leading-none text-text no-underline"
            >
              <span className="px-btn grid size-8 place-items-center bg-panel pb-0.5">?</span>
            </Link>
          ) : null}
          <span className="flex-1" />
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
      {coins.map((code) => {
        const n = player.currencies[code] ?? 0;
        return (
          <span
            key={code}
            title={`${COIN_NAME[code]}: ${n.toLocaleString("vi-VN")}`}
            className="px-inset flex h-7 shrink-0 items-center gap-1 px-1.5 text-lg"
          >
            <SmallIcon icon={code} label={COIN_NAME[code]} />
            {/* Chỉ một loại tiền thì đủ chỗ ghi trọn số để so với giá. */}
            {coins.length === 1 ? n.toLocaleString("vi-VN") : shortNumber(n)}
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
