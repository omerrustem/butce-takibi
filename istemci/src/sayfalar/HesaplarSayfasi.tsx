import { useState, type FormEvent } from 'react';
import { hesapEkle, hesapGuncelle, hesaplariGetir, hesapSil } from '../api/servisler';
import { BosDurum, HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import type { Hesap, HesapTuru } from '../tipler';
import { isaretliKurusaCevir, kurusuMetne, tlBicimle } from '../yardimcilar/para';

const TUR_ADLARI: Record<HesapTuru, string> = { nakit: 'Nakit', banka: 'Banka', kredi: 'Kredi kartı' };
const BOS_FORM = { ad: '', tur: 'banka' as HesapTuru, acilis: '' };

export function HesaplarSayfasi() {
  const liste = useYukle((signal) => hesaplariGetir(signal), []);
  const [form, setForm] = useState(BOS_FORM);
  const [duzenlenen, setDuzenlenen] = useState<Hesap | null>(null);
  const [dokunuldu, setDokunuldu] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const acilisKurus = isaretliKurusaCevir(form.acilis);
  const hatalar = {
    ad: form.ad.trim() ? null : 'Hesap adı gerekli',
    acilis: acilisKurus === null ? 'Geçerli bir tutar girin (ör. 2500,00 ya da kredi borcu için -1500)' : null,
  };

  function duzenle(h: Hesap) {
    setDuzenlenen(h);
    setForm({ ad: h.ad, tur: h.tur, acilis: kurusuMetne(h.acilisKurus) });
    setDokunuldu(false);
    setHata(null);
  }

  function sifirla() {
    setDuzenlenen(null);
    setForm(BOS_FORM);
    setDokunuldu(false);
  }

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setDokunuldu(true);
    if (hatalar.ad || acilisKurus === null) return;
    setGonderiliyor(true);
    setHata(null);
    const govde = { ad: form.ad.trim(), tur: form.tur, acilisKurus };
    try {
      if (duzenlenen) await hesapGuncelle(duzenlenen.id, govde);
      else await hesapEkle(govde);
      sifirla();
      liste.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Kaydedilemedi');
    } finally {
      setGonderiliyor(false);
    }
  }

  async function sil(h: Hesap) {
    if (!window.confirm(`"${h.ad}" hesabı ve bu hesaba ait TÜM işlemler silinsin mi?`)) return;
    try {
      await hesapSil(h.id);
      if (duzenlenen?.id === h.id) sifirla();
      liste.yenile();
    } catch (err) {
      setHata(err instanceof Error ? err.message : 'Silinemedi');
    }
  }

  const toplam = liste.veri?.reduce((t, h) => t + h.bakiyeKurus, 0) ?? 0;

  return (
    <section>
      <div className="sayfa-basligi">
        <h1>Hesaplar</h1>
        {liste.veri && liste.veri.length > 0 && (
          <p className="toplam-varlik">
            Toplam: <strong className={toplam < 0 ? 'metin-gider' : ''}>{tlBicimle(toplam)}</strong>
          </p>
        )}
      </div>

      {liste.yukleniyor && !liste.veri && <Yukleniyor />}
      {liste.hata && <HataKutusu mesaj={liste.hata} yenile={liste.yenile} />}
      {liste.veri && liste.veri.length === 0 && (
        <BosDurum baslik="Henüz hesap yok">Aşağıdaki formdan nakit, banka ya da kredi kartı hesabınızı ekleyin.</BosDurum>
      )}

      {liste.veri && liste.veri.length > 0 && (
        <div className="kart-izgarasi">
          {liste.veri.map((h) => (
            <article key={h.id} className={`kart hesap-karti hesap-${h.tur}`}>
              <div className="hesap-karti-ust">
                <h2>{h.ad}</h2>
                <span className="rozet">{TUR_ADLARI[h.tur]}</span>
              </div>
              <p className={`hesap-bakiye tabular ${h.bakiyeKurus < 0 ? 'metin-gider' : ''}`}>{tlBicimle(h.bakiyeKurus)}</p>
              <p className="metin-soluk kucuk">Açılış: {tlBicimle(h.acilisKurus)}</p>
              <div className="dugme-grubu">
                <button type="button" className="dugme dugme-ince" onClick={() => duzenle(h)}>Düzenle</button>
                <button type="button" className="dugme dugme-ince dugme-tehlike" onClick={() => sil(h)}>Sil</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <form className="kart form-izgara satir-formu" onSubmit={gonder} noValidate>
        <h2 className="alan-genis">{duzenlenen ? `"${duzenlenen.ad}" hesabını düzenle` : 'Yeni hesap'}</h2>
        <label className="alan">
          <span>Hesap adı</span>
          <input value={form.ad} maxLength={60} onChange={(e) => setForm({ ...form, ad: e.target.value })} aria-invalid={dokunuldu && !!hatalar.ad} />
          {dokunuldu && hatalar.ad && <small className="alan-hatasi">{hatalar.ad}</small>}
        </label>
        <label className="alan">
          <span>Tür</span>
          <select value={form.tur} onChange={(e) => setForm({ ...form, tur: e.target.value as HesapTuru })}>
            {Object.entries(TUR_ADLARI).map(([d, ad]) => <option key={d} value={d}>{ad}</option>)}
          </select>
        </label>
        <label className="alan">
          <span>Açılış bakiyesi (TL)</span>
          <input inputMode="decimal" placeholder="0" value={form.acilis} onChange={(e) => setForm({ ...form, acilis: e.target.value })} aria-invalid={dokunuldu && !!hatalar.acilis} />
          {dokunuldu && hatalar.acilis && <small className="alan-hatasi">{hatalar.acilis}</small>}
        </label>
        {hata && <p className="form-hatasi alan-genis" role="alert">{hata}</p>}
        <div className="dugme-grubu alan-genis">
          <button type="submit" className="dugme dugme-ana" disabled={gonderiliyor}>
            {duzenlenen ? 'Güncelle' : 'Hesap ekle'}
          </button>
          {duzenlenen && <button type="button" className="dugme" onClick={sifirla}>Vazgeç</button>}
        </div>
      </form>
    </section>
  );
}
