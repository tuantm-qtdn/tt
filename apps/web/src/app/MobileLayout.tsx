import { NavLink, Outlet } from "react-router";
import { PixelIcon } from "../components/ui/PixelIcon.tsx";
import { TABS } from "./tabs.ts";

/** Khung dọc rộng tối đa 430 px, căn giữa trên máy tính. */
export function MobileLayout() {
  return (
    <div className="mx-auto flex h-dvh max-w-[430px] flex-col border-x-2 border-line bg-ink">
      <main className="flex-1 overflow-y-auto">
        <Outlet />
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
