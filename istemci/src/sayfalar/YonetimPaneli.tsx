import { useState, type FormEvent } from 'react';
import {
  varsayilanKategoriEkle, varsayilanKategoriGuncelle, varsayilanKategorileriGetir, yonetimOzetiGetir,
} from '../api/servisler';
import { HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import type { IslemTuru, Kategori } from '../tipler';

export function YonetimPaneli() {
  const ozet = useYukle((signal) => yonetimOzetiGetir(signal), []);
  const kategoriler = useYukle((signal) => varsayilanKategorileriGetir(signal), []);
  const [ad, setAd] = useState('');
  const [tur, setTur] = useState<IslemTuru>('gider');
  const [duzenlenen, setDuzenlenen] = useState<{ id: number; ad: string; tur: IslemTuru } | null>(null);
  const [hata, setHata] = useState<string | null>(null);

  async function ekle(e: FormEvent) {
    e.preventDefault();
    if (!ad.trim()) {
      setHata('Kategori adı gerekli');
      return;
    }
    setHata(null);
    try {
      await varsayilanKategoriEkle({ ad: ad.trim(), tur });
      setAd('');
      kategoriler.yenile();
      ozet.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Eklenemedi');
    }
  }

  async function kaydet(k: Kategori) {
    if (!duzenlenen || !duzenlenen.ad.trim()) return;
    try {
      await varsayilanKategoriGuncelle(k.id, { ad: duzenlenen.ad.trim(), tur: duzenlenen.tur });
      setDuzenlenen(null);
      setHata(null);
      kategoriler.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Güncellenemedi');
    }
  }

  const sayilar = ozet.veri
    ? [
        ['Kullanıcı', ozet.veri.kullaniciSayisi],
        ['Hesap', ozet.veri.hesapSayisi],
        ['İşlem', ozet.veri.islemSayisi],
        ['Bütçe', ozet.veri.butceSayisi],
        ['Varsayılan kategori', ozet.veri.varsayilanKategoriSayisi],
      ]
    : [];

  return (
    <section>
      <div className="sayfa-basligi"><h1>Yönetim paneli</h1></div>
      <p className="bilgi">
        Gizlilik gereği yönetici kullanıcıların işlemlerini, hesaplarını ya da tutarlarını göremez; yalnız anonim sayılar gösterilir.
      </p>

      {ozet.yukleniyor && !ozet.veri && <Yukleniyor />}
      {ozet.hata && <HataKutusu mesaj={ozet.hata} yenile={ozet.yenile} />}
      {ozet.veri && (
        <div className="ozet-kutulari ozet-kutulari-5">
          {sayilar.map(([etiket, deger]) => (
            <div key={etiket} className="kart ozet-kutusu">
              <span className="ozet-etiket">{etiket}</span>
              <strong className="ozet-deger">{deger}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="kart">
        <h2>Varsayılan kategoriler</h2>
        <form className="form-izgara satir-formu ic-form" onSubmit={ekle} noValidate>
          <label className="alan">
            <span>Ad</span>
            <input value={ad} maxLength={50} onChange={(e) => setAd(e.target.value)} />
          </label>
          <label className="alan">
            <span>Tür</span>
            <select value={tur} onChange={(e) => setTur(e.target.value as IslemTuru)}>
              <option value="gider">Gider</option>
              <option value="gelir">Gelir</option>
            </select>
          </label>
          <div className="alan alan-dugme"><button type="submit" className="dugme dugme-ana">Ekle</button></div>
        </form>
        {hata && <p className="form-hatasi" role="alert">{hata}</p>}
        {kategoriler.yukleniyor && !kategoriler.veri && <Yukleniyor />}
        {kategoriler.hata && <HataKutusu mesaj={kategoriler.hata} yenile={kategoriler.yenile} />}
        <ul className="kategori-listesi">
          {kategoriler.veri?.map((k) => (
            <li key={k.id}>
              {duzenlenen?.id === k.id ? (
                <>
                  <input className="kucuk-girdi" aria-label="Kategori adı" value={duzenlenen.ad} onChange={(e) => setDuzenlenen({ ...duzenlenen, ad: e.target.value })} />
                  <select aria-label="Tür" value={duzenlenen.tur} onChange={(e) => setDuzenlenen({ ...duzenlenen, tur: e.target.value as IslemTuru })}>
                    <option value="gider">Gider</option>
                    <option value="gelir">Gelir</option>
                  </select>
                  <span className="dugme-grubu">
                    <button type="button" className="dugme dugme-ince dugme-ana" onClick={() => kaydet(k)}>Kaydet</button>
                    <button type="button" className="dugme dugme-ince" onClick={() => setDuzenlenen(null)}>Vazgeç</button>
                  </span>
                </>
              ) : (
                <>
                  <span>{k.ad}</span>
                  <span className={`rozet rozet-${k.tur}`}>{k.tur === 'gelir' ? 'Gelir' : 'Gider'}</span>
                  <button type="button" className="dugme dugme-ince" onClick={() => setDuzenlenen({ id: k.id, ad: k.ad, tur: k.tur })}>Düzenle</button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
