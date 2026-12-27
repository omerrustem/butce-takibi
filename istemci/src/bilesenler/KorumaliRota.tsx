import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useOturum } from '../baglam/OturumBaglami';
import type { Rol } from '../tipler';
import { Yukleniyor } from './Durumlar';
import { YetkisizSayfasi } from '../sayfalar/YetkisizSayfasi';

/**
 * Giriş (ve istenirse rol) gerektiren sayfaları sarar. Bu yalnız kullanıcı deneyimidir;
 * asıl yetki denetimi sunucudadır (401/403).
 */
export function KorumaliRota({ rol, children }: { rol?: Rol; children?: ReactNode }) {
  const { kullanici, hazirlaniyor } = useOturum();
  const konum = useLocation();

  if (hazirlaniyor) return <Yukleniyor metin="Oturum denetleniyor…" />;
  if (!kullanici) return <Navigate to="/giris" replace state={{ geldigiYer: konum.pathname + konum.search }} />;
  if (rol && kullanici.rol !== rol) {
    // Yönetici kişisel sayfalara gelirse kendi paneline yönlendirilir.
    if (kullanici.rol === 'yonetici') return <Navigate to="/yonetim" replace />;
    return <YetkisizSayfasi />;
  }
  return children ?? <Outlet />;
}
