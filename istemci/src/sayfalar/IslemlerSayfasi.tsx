import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { hesaplariGetir, islemleriCsvIndir, islemleriGetir, islemSil, kategorileriGetir } from '../api/servisler';
import { BosDurum, HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { Sayfalama } from '../bilesenler/Sayfalama';
import { useYukle } from '../kancalar/useYukle';
import { tlBicimle } from '../yardimcilar/para';
import { tarihBicimle } from '../yardimcilar/tarih';

const BOYUT = 15;
const SUZGEC_ALANLARI = ['baslangic', 'bitis', 'hesapId', 'kategoriId', 'tur'] as const;
type SuzgecAlani = (typeof SUZGEC_ALANLARI)[number];

export function IslemlerSayfasi() {
  // Süzgeçler URL'de tutulur: sayfa yenilense ya da bağlantı paylaşılsa da görünüm korunur.
  const [parametreler, setParametreler] = useSearchParams();
  const suzgec = Object.fromEntries(SUZGEC_ALANLARI.map((a) => [a, parametreler.get(a) ?? ''])) as Record<SuzgecAlani, string>;
  const sayfa = Math.max(1, Number(parametreler.get('sayfa')) || 1);
  const [islemHatasi, setIslemHatasi] = useState<string | null>(null);

  const secenekler = useYukle(
    async (signal) => {
      const [hesaplar, kategoriler] = await Promise.all([hesaplariGetir(signal), kategorileriGetir(signal)]);
      return { hesaplar, kategoriler };
    },
    [],
  );
  const liste = useYukle(
    (signal) => islemleriGetir({ ...suzgec, sayfa, boyut: BOYUT }, signal),
    [suzgec.baslangic, suzgec.bitis, suzgec.hesapId, suzgec.kategoriId, suzgec.tur, sayfa],
  );

  function suzgecDegistir(alan: SuzgecAlani, deger: string) {
    const yeni = new URLSearchParams(parametreler);
    if (deger) yeni.set(alan, deger);
    else yeni.delete(alan);
    yeni.delete('sayfa'); // süzgeç değişince ilk sayfaya dön
    setParametreler(yeni);
  }

  function sayfaDegistir(yeniSayfa: number) {
    const yeni = new URLSearchParams(parametreler);
    yeni.set('sayfa', String(yeniSayfa));
    setParametreler(yeni);
  }

  async function sil(id: number) {
    if (!window.confirm('Bu işlem silinsin mi?')) return;
    setIslemHatasi(null);
    try {
      await islemSil(id);
      liste.yenile();
    } catch (e) {
      setIslemHatasi(e instanceof Error ? e.message : 'Silinemedi');
    }
  }

  async function csvIndir() {
    try {
      await islemleriCsvIndir();
    } catch (e) {
      setIslemHatasi(e instanceof Error ? e.message : 'İndirilemedi');
    }
  }

  const kategoriler = (secenekler.veri?.kategoriler ?? []).filter((k) => !suzgec.tur || k.tur === suzgec.tur);
  const suzgecVar = SUZGEC_ALANLARI.some((a) => suzgec[a]);

  return (
    <section>
      <div className="sayfa-basligi">
        <h1>İşlemler</h1>
        <div className="dugme-grubu">
          <button type="button" className="dugme" onClick={csvIndir}>CSV indir</button>
          <Link to="/islemler/yeni" className="dugme dugme-ana">+ Yeni işlem</Link>
        </div>
      </div>

      <form className="kart suzgec-formu" onSubmit={(e) => e.preventDefault()} aria-label="İşlem süzgeçleri">
        <label className="alan">
          <span>Başlangıç</span>
          <input type="date" value={suzgec.baslangic} onChange={(e) => suzgecDegistir('baslangic', e.target.value)} />
        </label>
        <label className="alan">
          <span>Bitiş</span>
          <input type="date" value={suzgec.bitis} onChange={(e) => suzgecDegistir('bitis', e.target.value)} />
        </label>
        <label className="alan">
          <span>Tür</span>
          <select value={suzgec.tur} onChange={(e) => suzgecDegistir('tur', e.target.value)}>
            <option value="">Tümü</option>
            <option value="gelir">Gelir</option>
            <option value="gider">Gider</option>
          </select>
        </label>
        <label className="alan">
          <span>Hesap</span>
          <select value={suzgec.hesapId} onChange={(e) => suzgecDegistir('hesapId', e.target.value)}>
            <option value="">Tümü</option>
            {secenekler.veri?.hesaplar.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
          </select>
        </label>
        <label className="alan">
          <span>Kategori</span>
          <select value={suzgec.kategoriId} onChange={(e) => suzgecDegistir('kategoriId', e.target.value)}>
            <option value="">Tümü</option>
            {kategoriler.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
          </select>
        </label>
        {suzgecVar && (
          <button type="button" className="dugme dugme-ince suzgec-temizle" onClick={() => setParametreler({})}>
            Süzgeçleri temizle
          </button>
        )}
      </form>

      {islemHatasi && <HataKutusu mesaj={islemHatasi} />}
      {liste.yukleniyor && !liste.veri && <Yukleniyor />}
      {liste.hata && <HataKutusu mesaj={liste.hata} yenile={liste.yenile} />}

      {liste.veri && liste.veri.kayitlar.length === 0 && (
        <BosDurum baslik={suzgecVar ? 'Süzgeçlere uyan işlem yok' : 'Henüz işlem yok'}>
          <Link to="/islemler/yeni">Yeni işlem ekleyin</Link>
        </BosDurum>
      )}

      {liste.veri && liste.veri.kayitlar.length > 0 && (
        <div className={`kart tablo-kart ${liste.yukleniyor ? 'soluklas' : ''}`}>
          <div className="tablo-sarici">
            <table className="tablo">
              <thead>
                <tr>
                  <th scope="col">Tarih</th>
                  <th scope="col">Açıklama</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Hesap</th>
                  <th scope="col" className="sag">Tutar</th>
                  <th scope="col"><span className="gorunmez">Eylemler</span></th>
                </tr>
              </thead>
              <tbody>
                {liste.veri.kayitlar.map((i) => (
                  <tr key={i.id}>
                    <td className="tabular">{tarihBicimle(i.tarih)}</td>
                    <td>{i.aciklama || <span className="metin-soluk">—</span>}</td>
                    <td><span className={`rozet rozet-${i.tur}`}>{i.kategoriAd}</span></td>
                    <td>{i.hesapAd}</td>
                    <td className={`sag tabular ${i.tur === 'gelir' ? 'metin-gelir' : 'metin-gider'}`}>
                      {i.tur === 'gelir' ? '+' : '−'}{tlBicimle(i.tutarKurus)}
                    </td>
                    <td className="eylemler">
                      <Link to={`/islemler/${i.id}`} className="dugme dugme-ince">Düzenle</Link>
                      <button type="button" className="dugme dugme-ince dugme-tehlike" onClick={() => sil(i.id)}>Sil</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Sayfalama sayfa={sayfa} boyut={BOYUT} toplam={liste.veri.toplam} degistir={sayfaDegistir} />
        </div>
      )}
    </section>
  );
}
