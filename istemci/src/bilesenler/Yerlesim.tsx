import { NavLink, Outlet, useNavigate } from 'react-router';
import { useOturum } from '../baglam/OturumBaglami';

const KULLANICI_MENUSU = [
  { yol: '/', ad: 'Özet', tam: true },
  { yol: '/islemler', ad: 'İşlemler', tam: false },
  { yol: '/hesaplar', ad: 'Hesaplar', tam: false },
  { yol: '/butceler', ad: 'Bütçeler', tam: false },
  { yol: '/kategoriler', ad: 'Kategoriler', tam: false },
];

export function Yerlesim() {
  const { kullanici, cikis } = useOturum();
  const yonlendir = useNavigate();
  const menu = kullanici?.rol === 'yonetici' ? [{ yol: '/yonetim', ad: 'Yönetim', tam: false }] : KULLANICI_MENUSU;

  return (
    <div className="yerlesim">
      <a className="icerige-atla" href="#ana-icerik">
        İçeriğe atla
      </a>
      <header className="ust-cubuk">
        <div className="ust-cubuk-ic">
          <NavLink to={kullanici?.rol === 'yonetici' ? '/yonetim' : '/'} className="marka">
            <span className="marka-isaret" aria-hidden="true">₺</span>
            Bütçem
          </NavLink>
          <nav className="ana-menu" aria-label="Ana menü">
            {menu.map((m) => (
              <NavLink key={m.yol} to={m.yol} end={m.tam}>
                {m.ad}
              </NavLink>
            ))}
          </nav>
          <div className="kullanici-alani">
            <span className="kullanici-adi" title={kullanici?.rol}>
              {kullanici?.kullaniciAdi}
            </span>
            <button
              type="button"
              className="dugme dugme-ince"
              onClick={() => {
                cikis();
                yonlendir('/giris');
              }}
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>
      <main id="ana-icerik" className="icerik">
        <Outlet />
      </main>
    </div>
  );
}
