import { BrowserRouter, Route, Routes } from 'react-router';
import { OturumSaglayici } from './baglam/OturumBaglami';
import { KorumaliRota } from './bilesenler/KorumaliRota';
import { Yerlesim } from './bilesenler/Yerlesim';
import { BulunamadiSayfasi } from './sayfalar/BulunamadiSayfasi';
import { ButcelerSayfasi } from './sayfalar/ButcelerSayfasi';
import { GirisSayfasi } from './sayfalar/GirisSayfasi';
import { HesaplarSayfasi } from './sayfalar/HesaplarSayfasi';
import { IslemFormuSayfasi } from './sayfalar/IslemFormuSayfasi';
import { IslemlerSayfasi } from './sayfalar/IslemlerSayfasi';
import { KategorilerSayfasi } from './sayfalar/KategorilerSayfasi';
import { KayitSayfasi } from './sayfalar/KayitSayfasi';
import { OzetSayfasi } from './sayfalar/OzetSayfasi';
import { YonetimPaneli } from './sayfalar/YonetimPaneli';

export default function App() {
  return (
    <OturumSaglayici>
      <BrowserRouter>
        <Routes>
          {/* Giriş ve kayıt dışında herkese açık sayfa yok */}
          <Route path="/giris" element={<GirisSayfasi />} />
          <Route path="/kayit" element={<KayitSayfasi />} />

          <Route element={<KorumaliRota><Yerlesim /></KorumaliRota>}>
            <Route element={<KorumaliRota rol="kullanici" />}>
              <Route index element={<OzetSayfasi />} />
              <Route path="islemler" element={<IslemlerSayfasi />} />
              <Route path="islemler/yeni" element={<IslemFormuSayfasi />} />
              <Route path="islemler/:id" element={<IslemFormuSayfasi />} />
              <Route path="hesaplar" element={<HesaplarSayfasi />} />
              <Route path="butceler" element={<ButcelerSayfasi />} />
              <Route path="kategoriler" element={<KategorilerSayfasi />} />
            </Route>
            <Route path="yonetim" element={<KorumaliRota rol="yonetici"><YonetimPaneli /></KorumaliRota>} />
            <Route path="*" element={<BulunamadiSayfasi />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </OturumSaglayici>
  );
}
