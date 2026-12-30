import type { SheetSource } from "@tt/shared";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { audio } from "../audio/audio.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { clearInventory, needsBag, useInventory } from "../api/inventory.ts";
import { Waiting } from "../components/ui/Waiting.tsx";
import { upgradesFor } from "../components/ui/LucChien.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { ChonDaoChung, nextDaoChoice } from "../pages/DaoChungPage.tsx";
import { CreatePlayerScreen, LoginScreen, OfflineScreen } from "../pages/GateScreens.tsx";
import { prefetchPages } from "./lazy-page.tsx";
import { useSelectedCharacter, useSelectedRow } from "./selected-character.ts";
import { TABS } from "./tabs.ts";
import { useUnseen } from "./seen.ts";
import { subOf, TopBar } from "./TopBar.tsx";

/**
 * Khung dọc kín bề ngang điện thoại (iPhone lớn nhất rộng 440 px) và iPad; cỡ lưng chừng thì 430 px,
 * căn giữa. iPad nằm ngang thì thanh tab đứng bên trái và luôn hiện, kể cả ở màn phụ.
 */
export function MobileLayout() {
  useEffect(() => audio.music("dong-phu"), []);
  useEffect(prefetchPages, []);
  const player = usePlayer();
  const { pathname } = useLocation();
  // Màn phụ ẩn thanh tab: đường ra là nút quay lại, đáy màn dành cho nút chính.
  const sub = subOf(pathname) !== null;
  return (
    <div
      className={`mx-auto flex h-dvh flex-col bg-ink min-[500px]:max-w-[430px] pad:max-w-none ${player ? "ngang:pl-24" : ""} ${sub ? "[--day:max(24px,env(safe-area-inset-bottom))]" : "[--day:24px]"}`}
    >
      {player && !pathname.startsWith("/dev/") ? (
        <TopBar player={player} />
      ) : (
        <div className="h-[var(--mep-tren)] shrink-0" />
      )}
      {player ? <StaleBar /> : null}
      <main className="flex-1 overflow-y-auto pb-[var(--day)] ngang:mx-auto ngang:w-full ngang:max-w-[1400px]">
        <Suspense fallback={null}>
          <Gate />
        </Suspense>
      </main>
      {player ? <BottomNav player={player} hidden={sub} /> : null}
    </div>
  );
}

/** Rớt mạng giữa chừng: giữ màn đang xem, báo số liệu có thể cũ kèm nút thử lại. */
function StaleBar() {
  const { stale, refresh } = useGame();
  const [busy, setBusy] = useState(false);
  if (!stale) return null;
  return (
    <div
      role="alert"
      className="flex shrink-0 items-center gap-2 bg-[#2a1a1f] px-3 py-1 text-lg leading-tight text-[#ff8f85]"
    >
      <span className="min-w-0 flex-1">Mất kết nối, số liệu có thể đã cũ.</span>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void refresh().finally(() => setBusy(false));
        }}
        className="px-btn min-h-11 shrink-0 bg-panel px-3 pb-1 text-text disabled:opacity-50"
      >
        {busy ? "Đang thử…" : "Thử lại"}
      </button>
    </div>
  );
}

/** Số việc đang chờ của tu sĩ đang chọn ở từng tab; cùng nguồn với bảng Lực chiến. */
function useTabTodo(player: Player, character: string): Record<string, number> {
  const { items, load } = useInventory();
  // Hồ sơ đổi mà không rõ túi đồ có đổi không (khôi phục, chơi lại...) thì tải lại túi.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (needsBag(player)) void load();
  }, [player, load]);
  useEffect(() => clearInventory, []);
  return useMemo(() => {
    const all = upgradesFor(player, character, items ?? []);
    const todo = (source: SheetSource) => all.find((u) => u.source === source)?.count ?? 0;
    return {
      "/tu-si": todo("meridians"),
      "/hanh-trang": todo("gear"),
      "/cong-phap": todo("techniques"),
    };
  }, [player, character, items]);
}

function BottomNav({ player, hidden }: { player: Player; hidden: boolean }) {
  const character = useSelectedCharacter(player);
  const todo = useUnseen(useTabTodo(player, character), useLocation().pathname);
  // Ẩn bằng CSS chứ không gỡ, vì túi đồ dùng chung được giữ và tải lại từ đây.
  return (
    <nav
      aria-label="Điều hướng chính"
      className={`relative shrink-0 grid-cols-5 bg-bar pb-[env(safe-area-inset-bottom)] shadow-[inset_0_2px_var(--color-line)] ${hidden ? "hidden" : "grid"} ngang:fixed ngang:inset-y-0 ngang:left-0 ngang:z-10 ngang:grid ngang:w-24 ngang:grid-cols-1 ngang:content-center ngang:gap-2 ngang:pt-[var(--mep-tren)] ngang:shadow-[inset_-2px_0_var(--color-line)]`}
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          end={tab.path === "/"}
          className={({ isActive }) =>
            `relative flex h-[76px] ngang:h-[88px] flex-col items-center gap-1 whitespace-nowrap text-[17px] leading-none no-underline ${
              tab.main ? "text-gold" : "justify-center"
            } ${
              isActive && !tab.main
                ? "bg-panel text-gold shadow-[inset_0_4px_var(--color-gold)] ngang:shadow-[inset_4px_0_var(--color-gold)]"
                : tab.main
                  ? ""
                  : "text-muted"
            }`
          }
        >
          {tab.main ? (
            <span className="px-btn -mt-4 ngang:mt-0 grid size-[60px] place-items-center bg-on [--px-c:var(--color-gold)]">
              <ItemIcon item={tab.item ?? ""} zoom={1.5} />
            </span>
          ) : tab.item ? (
            <ItemIcon item={tab.item} />
          ) : (
            <CharacterIcon character={character} />
          )}
          {tab.label}
          {(todo[tab.path] ?? 0) > 0 ? (
            <span
              aria-label={`${todo[tab.path]} việc làm được`}
              className="absolute right-2 top-1.5 min-w-5 bg-cinnabar px-1 text-center text-base leading-5 text-[#fff4d6]"
            >
              {Math.min(99, todo[tab.path] ?? 0)}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}

/** Chưa đăng nhập hoặc chưa có hồ sơ thì hiện màn tương ứng thay cho trang; /dev/* luôn mở. */
function Gate() {
  const { status } = useGame();
  const me = useSelectedRow(status.kind === "ready" ? status.player : null);
  const { pathname } = useLocation();
  if (pathname.startsWith("/dev/")) return <Outlet />;
  if (status.kind === "loading") return <Waiting text="Đang mở động phủ…" />;
  if (status.kind === "login") return <LoginScreen />;
  if (status.kind === "offline") return <OfflineScreen message={status.message} />;
  if (!status.player) return <CreatePlayerScreen />;
  // Lên đại cảnh giới thì phải chọn Đạo chủng trước; Cài đặt vẫn mở để sao lưu, khôi phục.
  const gate = nextDaoChoice(me);
  if (gate && pathname !== "/them/cai-dat") return <ChonDaoChung me={me} gate={gate} />;
  return <Outlet />;
}
