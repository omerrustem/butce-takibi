import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useOturum } from '../baglam/OturumBaglami';

export function GirisSayfasi() {
  const { kullanici, giris } = useOturum();
  const yonlendir = useNavigate();
  const konum = useLocation();
  const [kullaniciAdi, setKullaniciAdi] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const geldigiYer = (konum.state as { geldigiYer?: string } | null)?.geldigiYer;
  const kayitMesaji = (konum.state as { kayitBasarili?: boolean } | null)?.kayitBasarili;

  if (kullanici) return <Navigate to={kullanici.rol === 'yonetici' ? '/yonetim' : '/'} replace />;

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (!kullaniciAdi.trim() || !sifre) {
      setHata('Kullanıcı adı ve şifre gerekli');
      return;
    }
    setGonderiliyor(true);
    setHata(null);
    try {
      const ben = await giris(kullaniciAdi.trim(), sifre);
      yonlendir(ben.rol === 'yonetici' ? '/yonetim' : (geldigiYer ?? '/'), { replace: true });
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Giriş başarısız');
      setGonderiliyor(false);
    }
  }

  return (
    <section className="kimlik-sayfasi">
      <form className="kart kimlik-kart" onSubmit={gonder} noValidate>
        <div className="marka marka-buyuk"><span className="marka-isaret" aria-hidden="true">₺</span>Bütçem</div>
        <h1>Giriş yap</h1>
        {kayitMesaji && <p className="bilgi">Kayıt tamam. Şimdi giriş yapabilirsiniz.</p>}
        <label className="alan">
          <span>Kullanıcı adı</span>
          <input autoComplete="username" value={kullaniciAdi} onChange={(e) => setKullaniciAdi(e.target.value)} autoFocus />
        </label>
        <label className="alan">
          <span>Şifre</span>
          <input type="password" autoComplete="current-password" value={sifre} onChange={(e) => setSifre(e.target.value)} />
        </label>
        {hata && <p className="form-hatasi" role="alert">{hata}</p>}
        <button type="submit" className="dugme dugme-ana dugme-genis" disabled={gonderiliyor}>
          {gonderiliyor ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
        <p className="metin-soluk">
          Hesabınız yok mu? <Link to="/kayit">Kayıt olun</Link>
        </p>
      </form>
    </section>
  );
}
