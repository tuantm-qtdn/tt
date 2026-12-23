import { useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { audio } from "../audio/audio.ts";
import { useGame } from "../api/game.tsx";
import { CreatePlayerScreen, LoginScreen, OfflineScreen } from "../pages/GateScreens.tsx";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { TABS } from "./tabs.ts";

/** Khung dọc rộng tối đa 430 px, căn giữa trên máy tính. */
export function MobileLayout() {
  useEffect(() => audio.music("dong-phu"), []);
  return (
    <div className="mx-auto flex h-dvh max-w-[430px] flex-col border-x-2 border-line bg-ink">
      <main className="flex-1 overflow-y-auto">
        <Gate />
      </main>
      <nav
        aria-label="Điều hướng chính"
        className="grid grid-cols-5 border-t-2 border-line bg-[#12141a] pb-[max(8px,env(safe-area-inset-bottom))]"
      >
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.path === "/"}
            className={({ isActive }) =>
              `flex min-h-14 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[16px] no-underline ${
                isActive ? "text-jade" : "text-muted"
              }`
            }
          >
            <PixelIcon name={tab.icon} />
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Chưa đăng nhập hoặc chưa có hồ sơ thì hiện màn tương ứng thay cho trang; /dev/* luôn mở. */
function Gate() {
  const { status } = useGame();
  const { pathname } = useLocation();
  if (pathname.startsWith("/dev/")) return <Outlet />;
  if (status.kind === "loading") return <p className="p-5 text-muted">Đang mở động phủ…</p>;
  if (status.kind === "login") return <LoginScreen />;
  if (status.kind === "offline") return <OfflineScreen message={status.message} />;
  if (!status.player) return <CreatePlayerScreen />;
  return <Outlet />;
}
