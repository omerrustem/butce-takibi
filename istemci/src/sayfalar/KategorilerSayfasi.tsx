import { useState, type FormEvent } from 'react';
import { kategoriEkle, kategorileriGetir, kategoriSil } from '../api/servisler';
import { HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import type { Kategori, IslemTuru } from '../tipler';

export function KategorilerSayfasi() {
  const liste = useYukle((signal) => kategorileriGetir(signal), []);
  const [ad, setAd] = useState('');
  const [tur, setTur] = useState<IslemTuru>('gider');
  const [dokunuldu, setDokunuldu] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  async function ekle(e: FormEvent) {
    e.preventDefault();
    setDokunuldu(true);
    if (!ad.trim()) return;
    setHata(null);
    try {
      await kategoriEkle({ ad: ad.trim(), tur });
      setAd('');
      setDokunuldu(false);
      liste.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Eklenemedi');
    }
  }

  async function sil(k: Kategori) {
    if (!window.confirm(`"${k.ad}" kategorisi silinsin mi?`)) return;
    setHata(null);
    try {
      await kategoriSil(k.id);
      liste.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Silinemedi');
    }
  }

  const grup = (t: IslemTuru) => liste.veri?.filter((k) => k.tur === t) ?? [];

  return (
    <section>
      <div className="sayfa-basligi"><h1>Kategoriler</h1></div>

      <form className="kart form-izgara satir-formu" onSubmit={ekle} noValidate>
        <h2 className="alan-genis">Kendi kategorinizi ekleyin</h2>
        <label className="alan">
          <span>Ad</span>
          <input value={ad} maxLength={50} onChange={(e) => setAd(e.target.value)} aria-invalid={dokunuldu && !ad.trim()} />
          {dokunuldu && !ad.trim() && <small className="alan-hatasi">Kategori adı gerekli</small>}
        </label>
        <label className="alan">
          <span>Tür</span>
          <select value={tur} onChange={(e) => setTur(e.target.value as IslemTuru)}>
            <option value="gider">Gider</option>
            <option value="gelir">Gelir</option>
          </select>
        </label>
        <div className="alan alan-dugme"><button type="submit" className="dugme dugme-ana">Ekle</button></div>
        {hata && <p className="form-hatasi alan-genis" role="alert">{hata}</p>}
      </form>

      {liste.yukleniyor && !liste.veri && <Yukleniyor />}
      {liste.hata && <HataKutusu mesaj={liste.hata} yenile={liste.yenile} />}
      {liste.veri && (
        <div className="iki-sutun">
          {(['gider', 'gelir'] as const).map((t) => (
            <div key={t} className="kart">
              <h2>{t === 'gider' ? 'Gider kategorileri' : 'Gelir kategorileri'}</h2>
              <ul className="kategori-listesi">
                {grup(t).map((k) => (
                  <li key={k.id}>
                    <span>{k.ad}</span>
                    {k.varsayilan ? (
                      <span className="rozet">Varsayılan</span>
                    ) : (
                      <button type="button" className="dugme dugme-ince dugme-tehlike" onClick={() => sil(k)}>Sil</button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
