import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { LinhSungPage } from "../pages/LinhSungPage.tsx";
import { DaoChungPage } from "../pages/DaoChungPage.tsx";
import { DongPhuPage } from "../pages/DongPhuPage.tsx";
import { lazyPage } from "./lazy-page.tsx";
import { MobileLayout } from "./MobileLayout.tsx";
import { RunLayout } from "./RunLayout.tsx";
import { VaoTranPage } from "../pages/VaoTranPage.tsx";
import { GameProvider } from "../api/game.tsx";

const CongPhapPage = lazyPage(() =>
  import("../pages/CongPhapPage.tsx").then((m) => m.CongPhapPage),
);
const DevFxPage = lazyPage(() => import("../pages/DevFxPage.tsx").then((m) => m.DevFxPage), false);
const DevSpritesPage = lazyPage(
  () => import("../pages/DevSpritesPage.tsx").then((m) => m.DevSpritesPage),
  false,
);
const DevUiPage = lazyPage(() => import("../pages/DevUiPage.tsx").then((m) => m.DevUiPage), false);
const HanhTrangPage = lazyPage(() =>
  import("../pages/HanhTrangPage.tsx").then((m) => m.HanhTrangPage),
);
const LuyenDanPage = lazyPage(() =>
  import("../pages/LuyenDanPage.tsx").then((m) => m.LuyenDanPage),
);
const LinhMachPage = lazyPage(() =>
  import("../pages/LinhMachPage.tsx").then((m) => m.LinhMachPage),
);
const ThapDoPage = lazyPage(() => import("../pages/ThapDoPage.tsx").then((m) => m.ThapDoPage));
const KinhMachPage = lazyPage(() =>
  import("../pages/KinhMachPage.tsx").then((m) => m.KinhMachPage),
);
const NgoaiTrangPage = lazyPage(() =>
  import("../pages/NgoaiTrangPage.tsx").then((m) => m.NgoaiTrangPage),
);
const XepHangPage = lazyPage(() => import("../pages/XepHangPage.tsx").then((m) => m.XepHangPage));
const BaoCacPage = lazyPage(() => import("../pages/BaoCacPage.tsx").then((m) => m.BaoCacPage));
const ThanhTuuPage = lazyPage(() =>
  import("../pages/ThanhTuuPage.tsx").then((m) => m.ThanhTuuPage),
);
const NhatKyPage = lazyPage(() => import("../pages/NhatKyPage.tsx").then((m) => m.NhatKyPage));
const HuongDanPage = lazyPage(() =>
  import("../pages/HuongDanPage.tsx").then((m) => m.HuongDanPage),
);
const CaiDatPage = lazyPage(() => import("../pages/CaiDatPage.tsx").then((m) => m.CaiDatPage));
const TuSiPage = lazyPage(() => import("../pages/TuSiPage.tsx").then((m) => m.TuSiPage));
const RunPage = lazyPage(() => import("../pages/RunPage.tsx").then((m) => m.RunPage));

export function App() {
  return (
    <BrowserRouter>
      <GameProvider>
        <Routes>
          <Route element={<RunLayout />}>
            <Route path="run" element={<RunPage />} />
          </Route>
          <Route element={<MobileLayout />}>
            <Route index element={<DongPhuPage />} />
            <Route path="vao-tran" element={<VaoTranPage />} />
            <Route path="hanh-trang" element={<HanhTrangPage />} />
            <Route path="cong-phap" element={<CongPhapPage />} />
            <Route path="tu-si" element={<TuSiPage />} />
            <Route path="huong-dan" element={<HuongDanPage />} />
            <Route path="them/luyen-dan" element={<LuyenDanPage />} />
            <Route path="them/bao-cac" element={<BaoCacPage />} />
            <Route path="them/linh-mach" element={<LinhMachPage />} />
            <Route path="them/thap-do" element={<ThapDoPage />} />
            <Route path="them/linh-sung" element={<LinhSungPage />} />
            <Route path="them/dao-chung" element={<DaoChungPage />} />
            <Route path="them/thanh-tuu" element={<ThanhTuuPage />} />
            <Route path="them/ky-luc" element={<XepHangPage key="ky-luc" start="ky-luc" />} />
            <Route path="them/xep-hang" element={<XepHangPage />} />
            <Route path="them/nhat-ky" element={<NhatKyPage />} />
            <Route path="them/cai-dat" element={<CaiDatPage />} />
            <Route path="tu-si/:id/kinh-mach" element={<KinhMachPage />} />
            <Route path="tu-si/:id/ngoai-trang" element={<NgoaiTrangPage />} />
            <Route path="dev/ui" element={<DevUiPage />} />
            <Route path="dev/fx" element={<DevFxPage />} />
            <Route path="dev/sprites" element={<DevSpritesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </GameProvider>
    </BrowserRouter>
  );
}
