import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { butceEkle, butceGuncelle, butceleriGetir, butceSil, kategorileriGetir } from '../api/servisler';
import { AySecici } from '../bilesenler/AySecici';
import { ButceCubugu } from '../bilesenler/ButceCubugu';
import { BosDurum, HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import type { Butce } from '../tipler';
import { kurusaCevir, kurusuMetne } from '../yardimcilar/para';
import { ayAdi, ayGecerliMi, buAy } from '../yardimcilar/tarih';

export function ButcelerSayfasi() {
  const [parametreler, setParametreler] = useSearchParams();
  const ham = parametreler.get('ay');
  const ay = ayGecerliMi(ham) ? ham : buAy();

  const butceler = useYukle((signal) => butceleriGetir(ay, signal), [ay]);
  const kategoriler = useYukle((signal) => kategorileriGetir(signal), []);

  const [kategoriId, setKategoriId] = useState('');
  const [sinir, setSinir] = useState('');
  const [dokunuldu, setDokunuldu] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [duzenlenen, setDuzenlenen] = useState<{ id: number; metin: string } | null>(null);

  const sinirKurus = kurusaCevir(sinir);
  const kullanilanlar = new Set(butceler.veri?.map((b) => b.kategoriId));
  const giderKategorileri = kategoriler.veri?.filter((k) => k.tur === 'gider') ?? [];

  async function ekle(e: FormEvent) {
    e.preventDefault();
    setDokunuldu(true);
    if (!kategoriId || sinirKurus === null) return;
    setHata(null);
    try {
      await butceEkle({ kategoriId: Number(kategoriId), ay, sinirKurus });
      setKategoriId('');
      setSinir('');
      setDokunuldu(false);
      butceler.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Eklenemedi'); // ör. 409: "Bu kategori için bu ay zaten bir bütçe var"
    }
  }

  async function guncelleKaydet(b: Butce) {
    const yeni = duzenlenen ? kurusaCevir(duzenlenen.metin) : null;
    if (yeni === null) {
      setHata('Geçerli bir sınır girin (ör. 1500,00)');
      return;
    }
    try {
      await butceGuncelle(b.id, yeni);
      setDuzenlenen(null);
      setHata(null);
      butceler.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Güncellenemedi');
    }
  }

  async function sil(b: Butce) {
    if (!window.confirm(`${b.kategoriAd} bütçesi silinsin mi?`)) return;
    try {
      await butceSil(b.id);
      butceler.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Silinemedi');
    }
  }

  return (
    <section>
      <div className="sayfa-basligi">
        <h1>Bütçeler</h1>
        <AySecici ay={ay} degistir={(yeni) => setParametreler({ ay: yeni })} />
      </div>

      <form className="kart form-izgara satir-formu" onSubmit={ekle} noValidate>
        <h2 className="alan-genis">{ayAdi(ay)} için yeni bütçe</h2>
        <label className="alan">
          <span>Gider kategorisi</span>
          <select value={kategoriId} onChange={(e) => setKategoriId(e.target.value)} aria-invalid={dokunuldu && !kategoriId}>
            <option value="">Seçin…</option>
            {giderKategorileri.map((k) => (
              <option key={k.id} value={k.id}>
                {k.ad}{kullanilanlar.has(k.id) ? ' (bu ay var)' : ''}
              </option>
            ))}
          </select>
          {dokunuldu && !kategoriId && <small className="alan-hatasi">Bir kategori seçin</small>}
        </label>
        <label className="alan">
          <span>Aylık sınır (TL)</span>
          <input inputMode="decimal" placeholder="ör. 1500,00" value={sinir} onChange={(e) => setSinir(e.target.value)} aria-invalid={dokunuldu && sinirKurus === null} />
          {dokunuldu && sinirKurus === null && <small className="alan-hatasi">Geçerli bir tutar girin (ör. 1500,00)</small>}
        </label>
        <div className="alan alan-dugme">
          <button type="submit" className="dugme dugme-ana">Bütçe ekle</button>
        </div>
        {hata && <p className="form-hatasi alan-genis" role="alert">{hata}</p>}
      </form>

      {butceler.yukleniyor && !butceler.veri && <Yukleniyor />}
      {butceler.hata && <HataKutusu mesaj={butceler.hata} yenile={butceler.yenile} />}
      {butceler.veri && butceler.veri.length === 0 && (
        <BosDurum baslik={`${ayAdi(ay)} için bütçe tanımlanmamış`}>Yukarıdaki formdan bir kategoriye aylık sınır koyun.</BosDurum>
      )}
      {butceler.veri && butceler.veri.length > 0 && (
        <div className="kart dikey-liste">
          {butceler.veri.map((b) => (
            <div key={b.id} className="butce-satiri">
              <ButceCubugu etiket={b.kategoriAd} harcanan={b.harcananKurus} sinir={b.sinirKurus} />
              {duzenlenen?.id === b.id ? (
                <div className="dugme-grubu">
                  <label className="gorunmez" htmlFor={`sinir-${b.id}`}>Yeni sınır</label>
                  <input id={`sinir-${b.id}`} className="kucuk-girdi" inputMode="decimal" value={duzenlenen.metin} onChange={(e) => setDuzenlenen({ id: b.id, metin: e.target.value })} autoFocus />
                  <button type="button" className="dugme dugme-ince dugme-ana" onClick={() => guncelleKaydet(b)}>Kaydet</button>
                  <button type="button" className="dugme dugme-ince" onClick={() => setDuzenlenen(null)}>Vazgeç</button>
                </div>
              ) : (
                <div className="dugme-grubu">
                  <button type="button" className="dugme dugme-ince" onClick={() => setDuzenlenen({ id: b.id, metin: kurusuMetne(b.sinirKurus) })}>Sınırı değiştir</button>
                  <button type="button" className="dugme dugme-ince dugme-tehlike" onClick={() => sil(b)}>Sil</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
