import { Outlet } from "react-router";

/** Khung cho màn trận: cùng khung 430 px nhưng không có thanh tab, dùng trọn chiều cao. */
export function RunLayout() {
  return (
    <div className="mx-auto h-dvh max-w-[430px] border-x-2 border-line bg-ink">
      <Outlet />
    </div>
  );
}
