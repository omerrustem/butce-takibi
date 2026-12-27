import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { hesaplariGetir, islemEkle, islemGetir, islemGuncelle, kategorileriGetir } from '../api/servisler';
import { BosDurum, HataKutusu, Yukleniyor } from '../bilesenler/Durumlar';
import { useYukle } from '../kancalar/useYukle';
import type { IslemTuru } from '../tipler';
import { kurusaCevir, kurusuMetne } from '../yardimcilar/para';
import { bugun } from '../yardimcilar/tarih';

interface FormDurumu {
  tur: IslemTuru;
  hesapId: string;
  kategoriId: string;
  tutar: string; // metin olarak tutulur: number tipinde "12," yazıldığı an değer bozulur
  tarih: string;
  aciklama: string;
}

/** Ekleme (/islemler/yeni) ve düzenleme (/islemler/:id) aynı bileşen. */
export function IslemFormuSayfasi() {
  const { id } = useParams();
  const duzenleme = id !== undefined;
  const islemId = Number(id);
  const yonlendir = useNavigate();

  const [form, setForm] = useState<FormDurumu>({
    tur: 'gider', hesapId: '', kategoriId: '', tutar: '', tarih: bugun(), aciklama: '',
  });
  const [dokunuldu, setDokunuldu] = useState(false);
  const [sunucuHatasi, setSunucuHatasi] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const veri = useYukle(
    async (signal) => {
      const [hesaplar, kategoriler, islem] = await Promise.all([
        hesaplariGetir(signal),
        kategorileriGetir(signal),
        duzenleme ? islemGetir(islemId, signal) : Promise.resolve(null),
      ]);
      return { hesaplar, kategoriler, islem };
    },
    [id],
  );

  // Veri gelince formu doldur (düzenlemede mevcut işlem, eklemede ilk hesap).
  useEffect(() => {
    if (!veri.veri) return;
    const { islem, hesaplar } = veri.veri;
    if (islem) {
      setForm({
        tur: islem.tur, hesapId: String(islem.hesapId), kategoriId: String(islem.kategoriId),
        tutar: kurusuMetne(islem.tutarKurus), tarih: islem.tarih, aciklama: islem.aciklama,
      });
    } else if (hesaplar.length > 0) {
      setForm((f) => (f.hesapId ? f : { ...f, hesapId: String(hesaplar[0].id) }));
    }
  }, [veri.veri]);

  const kurus = kurusaCevir(form.tutar);
  const hatalar = {
    hesapId: form.hesapId ? null : 'Bir hesap seçin',
    kategoriId: form.kategoriId ? null : 'Bir kategori seçin',
    tutar: kurus === null ? 'Geçerli bir tutar girin (ör. 1200,50)' : null,
    tarih: /^\d{4}-\d{2}-\d{2}$/.test(form.tarih) ? null : 'Tarih seçin',
    aciklama: form.aciklama.length <= 200 ? null : 'En fazla 200 karakter',
  };
  const gecerli = Object.values(hatalar).every((h) => h === null);

  function alan<K extends keyof FormDurumu>(ad: K, deger: FormDurumu[K]) {
    setForm((f) => ({ ...f, [ad]: deger }));
  }

  async function gonder(e: FormEvent) {
    e.preventDefault();
    setDokunuldu(true);
    if (!gecerli || kurus === null) return; // istemci doğrulaması kullanıcıya yardım eder; asıl koruma sunucuda (422)
    setGonderiliyor(true);
    setSunucuHatasi(null);
    const govde = {
      hesapId: Number(form.hesapId), kategoriId: Number(form.kategoriId),
      tutarKurus: kurus, tarih: form.tarih, aciklama: form.aciklama.trim(),
    };
    try {
      if (duzenleme) await islemGuncelle(islemId, govde);
      else await islemEkle(govde);
      yonlendir('/islemler');
    } catch (err) {
      setSunucuHatasi(err instanceof Error ? err.message : 'Kaydedilemedi');
      setGonderiliyor(false);
    }
  }

  if (veri.yukleniyor && !veri.veri) return <Yukleniyor />;
  if (veri.hata) return <HataKutusu mesaj={veri.hata} yenile={veri.yenile} />;
  if (veri.veri && veri.veri.hesaplar.length === 0) {
    return (
      <BosDurum baslik="Önce bir hesap ekleyin">
        İşlem kaydetmek için en az bir hesabınız (nakit, banka ya da kredi) olmalı. <Link to="/hesaplar">Hesaplar</Link>
      </BosDurum>
    );
  }

  const kategoriler = veri.veri?.kategoriler.filter((k) => k.tur === form.tur) ?? [];
  const hataGoster = (ad: keyof typeof hatalar) =>
    dokunuldu && hatalar[ad] ? <small className="alan-hatasi" id={`${ad}-hata`}>{hatalar[ad]}</small> : null;

  return (
    <section className="dar-sayfa">
      <div className="sayfa-basligi">
        <h1>{duzenleme ? 'İşlemi düzenle' : 'Yeni işlem'}</h1>
      </div>
      <form className="kart form-izgara" onSubmit={gonder} noValidate>
        <fieldset className="tur-secici">
          <legend>Tür</legend>
          {(['gider', 'gelir'] as const).map((t) => (
            <label key={t} className={`tur-secenek tur-${t} ${form.tur === t ? 'secili' : ''}`}>
              <input
                type="radio" name="tur" value={t} checked={form.tur === t}
                onChange={() => setForm((f) => ({ ...f, tur: t, kategoriId: '' }))}
              />
              {t === 'gider' ? 'Gider' : 'Gelir'}
            </label>
          ))}
        </fieldset>

        <label className="alan">
          <span>Tutar (TL)</span>
          <input
            inputMode="decimal" placeholder="ör. 1200,50" value={form.tutar}
            onChange={(e) => alan('tutar', e.target.value)}
            aria-invalid={dokunuldu && !!hatalar.tutar} aria-describedby="tutar-hata"
          />
          {hataGoster('tutar')}
          {!dokunuldu && <small className="metin-soluk">Kuruş için virgül kullanın, binlik ayracı yazmayın.</small>}
        </label>

        <label className="alan">
          <span>Tarih</span>
          <input type="date" value={form.tarih} onChange={(e) => alan('tarih', e.target.value)} aria-invalid={dokunuldu && !!hatalar.tarih} />
          {hataGoster('tarih')}
        </label>

        <label className="alan">
          <span>Hesap</span>
          <select value={form.hesapId} onChange={(e) => alan('hesapId', e.target.value)} aria-invalid={dokunuldu && !!hatalar.hesapId}>
            <option value="">Seçin…</option>
            {veri.veri?.hesaplar.map((h) => <option key={h.id} value={h.id}>{h.ad}</option>)}
          </select>
          {hataGoster('hesapId')}
        </label>

        <label className="alan">
          <span>Kategori</span>
          <select value={form.kategoriId} onChange={(e) => alan('kategoriId', e.target.value)} aria-invalid={dokunuldu && !!hatalar.kategoriId}>
            <option value="">Seçin…</option>
            {kategoriler.map((k) => <option key={k.id} value={k.id}>{k.ad}{k.varsayilan ? '' : ' (özel)'}</option>)}
          </select>
          {hataGoster('kategoriId')}
        </label>

        <label className="alan alan-genis">
          <span>Açıklama <span className="metin-soluk">(isteğe bağlı)</span></span>
          <input value={form.aciklama} maxLength={200} onChange={(e) => alan('aciklama', e.target.value)} />
          {hataGoster('aciklama')}
        </label>

        {sunucuHatasi && <p className="form-hatasi alan-genis" role="alert">{sunucuHatasi}</p>}

        <div className="dugme-grubu alan-genis">
          <button type="submit" className="dugme dugme-ana" disabled={gonderiliyor}>
            {gonderiliyor ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
          <Link to="/islemler" className="dugme">Vazgeç</Link>
        </div>
      </form>
    </section>
  );
}
