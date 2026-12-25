import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { CongPhapPage } from "../pages/CongPhapPage.tsx";
import { DevFxPage } from "../pages/DevFxPage.tsx";
import { DevSpritesPage } from "../pages/DevSpritesPage.tsx";
import { DevUiPage } from "../pages/DevUiPage.tsx";
import { DongPhuPage } from "../pages/DongPhuPage.tsx";
import { HanhTrangPage } from "../pages/HanhTrangPage.tsx";
import { LuyenDanPage } from "../pages/LuyenDanPage.tsx";
import { LinhMachPage } from "../pages/LinhMachPage.tsx";
import { LinhSungPage } from "../pages/LinhSungPage.tsx";
import { KinhMachPage } from "../pages/KinhMachPage.tsx";
import { NgoaiTrangPage } from "../pages/NgoaiTrangPage.tsx";
import { KyLucPage } from "../pages/KyLucPage.tsx";
import { XepHangPage } from "../pages/XepHangPage.tsx";
import { BaoCacPage } from "../pages/BaoCacPage.tsx";
import { ThanhTuuPage } from "../pages/ThanhTuuPage.tsx";
import { DaoChungPage } from "../pages/DaoChungPage.tsx";
import { NhatKyPage } from "../pages/NhatKyPage.tsx";
import { HuongDanPage } from "../pages/HuongDanPage.tsx";
import { CaiDatPage } from "../pages/CaiDatPage.tsx";
import { TuSiPage } from "../pages/TuSiPage.tsx";
import { MobileLayout } from "./MobileLayout.tsx";
import { RunLayout } from "./RunLayout.tsx";
import { RunPage } from "../pages/RunPage.tsx";
import { VaoTranPage } from "../pages/VaoTranPage.tsx";
import { GameProvider } from "../api/game.tsx";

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
            <Route path="them/linh-sung" element={<LinhSungPage />} />
            <Route path="them/dao-chung" element={<DaoChungPage />} />
            <Route path="them/thanh-tuu" element={<ThanhTuuPage />} />
            <Route path="them/ky-luc" element={<KyLucPage />} />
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
