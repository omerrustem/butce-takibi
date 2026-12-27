import { Link, useSearchParams } from 'react-router';
import { aylikRaporGetir, butceleriGetir } from '../api/servisler';
import { AySecici } from '../bilesenler/AySecici';
import { ButceCubugu } from '../bilesenler/ButceCubugu';
import { BosDurum, HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import { tlBicimle } from '../yardimcilar/para';
import { ayAdi, ayGecerliMi, buAy } from '../yardimcilar/tarih';

export function OzetSayfasi() {
  const [parametreler, setParametreler] = useSearchParams();
  const ham = parametreler.get('ay');
  const ay = ayGecerliMi(ham) ? ham : buAy();

  const durum = useYukle(
    async (signal) => {
      const [rapor, butceler] = await Promise.all([aylikRaporGetir(ay, signal), butceleriGetir(ay, signal)]);
      return { rapor, butceler };
    },
    [ay],
  );

  const giderler = durum.veri?.rapor.kategoriler.filter((k) => k.tur === 'gider' && k.toplamKurus > 0) ?? [];
  const enBuyukGider = Math.max(1, ...giderler.map((k) => k.toplamKurus));

  return (
    <section>
      <div className="sayfa-basligi">
        <h1>Aylık özet</h1>
        <AySecici ay={ay} degistir={(yeni) => setParametreler({ ay: yeni })} />
      </div>

      {durum.yukleniyor && !durum.veri && <Yukleniyor />}
      {durum.hata && <HataKutusu mesaj={durum.hata} yenile={durum.yenile} />}

      {durum.veri && (
        <div className={durum.yukleniyor ? 'soluklas' : undefined}>
          <div className="ozet-kutulari">
            <div className="kart ozet-kutusu">
              <span className="ozet-etiket">Gelir</span>
              <strong className="ozet-deger metin-gelir">{tlBicimle(durum.veri.rapor.toplamGelirKurus)}</strong>
            </div>
            <div className="kart ozet-kutusu">
              <span className="ozet-etiket">Gider</span>
              <strong className="ozet-deger metin-gider">{tlBicimle(durum.veri.rapor.toplamGiderKurus)}</strong>
            </div>
            <div className="kart ozet-kutusu">
              <span className="ozet-etiket">Net</span>
              <strong className={`ozet-deger ${durum.veri.rapor.netKurus < 0 ? 'metin-gider' : ''}`}>
                {tlBicimle(durum.veri.rapor.netKurus)}
              </strong>
            </div>
          </div>

          <div className="iki-sutun">
            <div className="kart">
              <div className="kart-basligi">
                <h2>Bütçeler</h2>
                <Link to={`/butceler?ay=${ay}`} className="kucuk-baglanti">Yönet →</Link>
              </div>
              {durum.veri.butceler.length === 0 ? (
                <BosDurum baslik={`${ayAdi(ay)} için bütçe yok`}>
                  <Link to={`/butceler?ay=${ay}`}>Bir kategoriye aylık sınır koyun</Link>
                </BosDurum>
              ) : (
                <div className="dikey-liste">
                  {durum.veri.butceler.map((b) => (
                    <ButceCubugu key={b.id} etiket={b.kategoriAd} harcanan={b.harcananKurus} sinir={b.sinirKurus} />
                  ))}
                </div>
              )}
            </div>

            <div className="kart">
              <div className="kart-basligi">
                <h2>Kategori başına harcama</h2>
                <Link to={`/islemler?tur=gider&baslangic=${ay}-01&bitis=${ay}-31`} className="kucuk-baglanti">
                  İşlemler →
                </Link>
              </div>
              {giderler.length === 0 ? (
                <BosDurum baslik="Bu ay harcama yok">
                  <Link to="/islemler/yeni">İlk işlemi ekleyin</Link>
                </BosDurum>
              ) : (
                <ul className="yatay-grafik">
                  {giderler.map((k) => (
                    <li key={k.kategoriId}>
                      <span className="yatay-grafik-ad">{k.kategoriAd}</span>
                      <span className="yatay-grafik-iz" aria-hidden="true">
                        <span style={{ width: `${(k.toplamKurus * 100) / enBuyukGider}%` }} />
                      </span>
                      <span className="yatay-grafik-deger">{tlBicimle(k.toplamKurus)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
