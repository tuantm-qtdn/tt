import { Suspense } from "react";
import { Outlet } from "react-router";
import { Waiting } from "../components/ui/Waiting.tsx";

/** Khung cho màn trận: không có thanh tab, phủ kín điện thoại; chỉ màn rộng mới có viền hai bên. */
export function RunLayout() {
  return (
    <div className="mx-auto h-dvh border-line min-[500px]:max-w-[430px] min-[500px]:border-x-2 bg-ink">
      <Suspense fallback={<Waiting text="Đang mở bí cảnh…" />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
