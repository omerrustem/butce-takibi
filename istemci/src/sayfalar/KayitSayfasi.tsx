import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { kayitOl } from '../api/servisler';
import { useOturum } from '../baglam/OturumBaglami';

export function KayitSayfasi() {
  const { kullanici } = useOturum();
  const yonlendir = useNavigate();
  const [kullaniciAdi, setKullaniciAdi] = useState('');
  const [sifre, setSifre] = useState('');
  const [sifreTekrar, setSifreTekrar] = useState('');
  const [dokunuldu, setDokunuldu] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  if (kullanici) return <Navigate to="/" replace />;

  const hatalar = {
    kullaniciAdi: /^[A-Za-z0-9_.-]{3,50}$/.test(kullaniciAdi)
      ? null
      : '3–50 karakter; harf, rakam, nokta, tire ya da alt çizgi',
    sifre: sifre.length >= 8 ? null : 'Şifre en az 8 karakter olmalı',
    sifreTekrar: sifre === sifreTekrar ? null : 'Şifreler eşleşmiyor',
  };
  const gecerli = !hatalar.kullaniciAdi && !hatalar.sifre && !hatalar.sifreTekrar;

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setDokunuldu(true);
    if (!gecerli) return;
    setGonderiliyor(true);
    setHata(null);
    try {
      await kayitOl(kullaniciAdi, sifre);
      yonlendir('/giris', { state: { kayitBasarili: true } });
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kayıt başarısız');
      setGonderiliyor(false);
    }
  }

  return (
    <section className="kimlik-sayfasi">
      <form className="kart kimlik-kart" onSubmit={gonder} noValidate>
        <div className="marka marka-buyuk"><span className="marka-isaret" aria-hidden="true">₺</span>Bütçem</div>
        <h1>Kayıt ol</h1>
        <label className="alan">
          <span>Kullanıcı adı</span>
          <input
            autoComplete="username"
            value={kullaniciAdi}
            onChange={(e) => setKullaniciAdi(e.target.value)}
            aria-invalid={dokunuldu && !!hatalar.kullaniciAdi}
            autoFocus
          />
          {dokunuldu && hatalar.kullaniciAdi && <small className="alan-hatasi">{hatalar.kullaniciAdi}</small>}
        </label>
        <label className="alan">
          <span>Şifre</span>
          <input
            type="password"
            autoComplete="new-password"
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            aria-invalid={dokunuldu && !!hatalar.sifre}
          />
          {dokunuldu && hatalar.sifre && <small className="alan-hatasi">{hatalar.sifre}</small>}
        </label>
        <label className="alan">
          <span>Şifre (tekrar)</span>
          <input
            type="password"
            autoComplete="new-password"
            value={sifreTekrar}
            onChange={(e) => setSifreTekrar(e.target.value)}
            aria-invalid={dokunuldu && !!hatalar.sifreTekrar}
          />
          {dokunuldu && hatalar.sifreTekrar && <small className="alan-hatasi">{hatalar.sifreTekrar}</small>}
        </label>
        {hata && <p className="form-hatasi" role="alert">{hata}</p>}
        <button type="submit" className="dugme dugme-ana dugme-genis" disabled={gonderiliyor}>
          {gonderiliyor ? 'Kaydediliyor…' : 'Kayıt ol'}
        </button>
        <p className="metin-soluk">
          Zaten hesabınız var mı? <Link to="/giris">Giriş yapın</Link>
        </p>
      </form>
    </section>
  );
}
