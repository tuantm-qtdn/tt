import type { SheetSource } from "@tt/shared";
import { useEffect, useMemo, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { audio } from "../audio/audio.ts";
import { type Player, useGame, usePlayer } from "../api/game.tsx";
import { clearInventory, needsBag, useInventory } from "../api/inventory.ts";
import { Waiting } from "../components/ui/Waiting.tsx";
import { upgradesFor } from "../components/ui/LucChien.tsx";
import { CharacterIcon, ItemIcon } from "../components/ui/SheetIcon.tsx";
import { ChonDaoChung, nextDaoChoice } from "../pages/DaoChungPage.tsx";
import { CreatePlayerScreen, LoginScreen, OfflineScreen } from "../pages/GateScreens.tsx";
import { useSelectedCharacter, useSelectedRow } from "./selected-character.ts";
import { TABS } from "./tabs.ts";
import { hasMeridianPoints, TopBar } from "./TopBar.tsx";

/** Khung dọc kín bề ngang điện thoại (iPhone lớn nhất rộng 440 px); màn rộng thì 430 px, căn giữa. */
export function MobileLayout() {
  useEffect(() => audio.music("dong-phu"), []);
  const player = usePlayer();
  const { pathname } = useLocation();
  return (
    <div className="mx-auto flex h-dvh min-[500px]:max-w-[430px] flex-col bg-ink">
      {player && !pathname.startsWith("/dev/") ? (
        <TopBar player={player} />
      ) : (
        <div className="h-[var(--mep-tren)] shrink-0" />
      )}
      <main className="flex-1 overflow-y-auto pb-6">
        <Gate />
      </main>
      {player ? <BottomNav player={player} /> : null}
    </div>
  );
}

/** Việc đang chờ của tu sĩ đang chọn ở từng tab, để hiện chấm đỏ; cùng nguồn với màn Vào trận. */
function useTabTodo(player: Player, character: string): Record<string, string | undefined> {
  const { items, load } = useInventory();
  // Hồ sơ đổi mà không rõ túi đồ có đổi không (khôi phục, chơi lại...) thì tải lại túi.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (needsBag(player)) void load();
  }, [player, load]);
  useEffect(() => clearInventory, []);
  return useMemo(() => {
    const todo = (source: SheetSource) =>
      upgradesFor(player, character, items ?? []).find((u) => u.source === source)?.text;
    return {
      "/tu-si": hasMeridianPoints(player) ? "có điểm kinh mạch chưa dùng" : undefined,
      "/hanh-trang": todo("gear"),
      "/cong-phap": todo("techniques"),
    };
  }, [player, character, items]);
}

function BottomNav({ player }: { player: Player }) {
  const character = useSelectedCharacter(player);
  const todo = useTabTodo(player, character);
  return (
    <nav
      aria-label="Điều hướng chính"
      className="relative grid shrink-0 grid-cols-5 bg-bar pb-[env(safe-area-inset-bottom)] shadow-[inset_0_2px_var(--color-line)]"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          end={tab.path === "/"}
          className={({ isActive }) =>
            `relative flex h-[76px] flex-col items-center gap-1 whitespace-nowrap text-[17px] leading-none no-underline ${
              tab.main ? "text-gold" : "justify-center"
            } ${
              isActive && !tab.main
                ? "bg-panel text-gold shadow-[inset_0_4px_var(--color-gold)]"
                : tab.main
                  ? ""
                  : "text-muted"
            }`
          }
        >
          {tab.main ? (
            <span className="px-btn -mt-4 grid size-[60px] place-items-center bg-cinnabar [--px-c:var(--color-gold)]">
              <ItemIcon item={tab.item ?? ""} />
            </span>
          ) : tab.item ? (
            <ItemIcon item={tab.item} />
          ) : (
            <CharacterIcon character={character} />
          )}
          {tab.label}
          {todo[tab.path] ? (
            <span
              role="img"
              aria-label={todo[tab.path]}
              className="absolute right-3 top-2 size-2.5 bg-cinnabar"
            />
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
