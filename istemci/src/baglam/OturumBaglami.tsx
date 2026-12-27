import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { tokenOku, tokenYaz, yetkisizDinleyiciAyarla } from '../api/istemci';
import { beniGetir, tokenAl } from '../api/servisler';
import type { Kullanici } from '../tipler';

interface OturumDegeri {
  kullanici: Kullanici | null;
  hazirlaniyor: boolean; // sayfa yenilendiğinde token doğrulanana kadar true
  giris: (kullaniciAdi: string, sifre: string) => Promise<Kullanici>;
  cikis: () => void;
}

const OturumBaglami = createContext<OturumDegeri | null>(null);

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [kullanici, setKullanici] = useState<Kullanici | null>(null);
  const [hazirlaniyor, setHazirlaniyor] = useState<boolean>(() => tokenOku() !== null);

  const cikis = useCallback(() => {
    tokenYaz(null);
    setKullanici(null);
  }, []);

  // Sayfa yenilendiğinde oturumu korumak için kayıtlı token'ı /auth/ben ile doğrula.
  useEffect(() => {
    if (tokenOku() === null) return;
    const denetleyici = new AbortController();
    beniGetir(denetleyici.signal)
      .then(setKullanici)
      .catch((hata: unknown) => {
        if (hata instanceof DOMException && hata.name === 'AbortError') return;
        tokenYaz(null);
      })
      .finally(() => {
        if (!denetleyici.signal.aborted) setHazirlaniyor(false);
      });
    return () => denetleyici.abort();
  }, []);

  // Herhangi bir istek 401 alırsa (token süresi doldu) oturumu kapat.
  useEffect(() => {
    yetkisizDinleyiciAyarla(cikis);
    return () => yetkisizDinleyiciAyarla(null);
  }, [cikis]);

  const giris = useCallback(async (kullaniciAdi: string, sifre: string) => {
    const { access_token } = await tokenAl(kullaniciAdi, sifre);
    tokenYaz(access_token);
    const ben = await beniGetir();
    setKullanici(ben);
    return ben;
  }, []);

  const deger = useMemo(() => ({ kullanici, hazirlaniyor, giris, cikis }), [kullanici, hazirlaniyor, giris, cikis]);
  return <OturumBaglami.Provider value={deger}>{children}</OturumBaglami.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useOturum(): OturumDegeri {
  const deger = useContext(OturumBaglami);
  if (deger === null) throw new Error('useOturum, OturumSaglayici içinde kullanılmalı');
  return deger;
}
