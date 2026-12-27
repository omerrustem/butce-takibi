import { useCallback, useEffect, useState, type DependencyList } from 'react';

export interface YuklemeDurumu<T> {
  veri: T | null;
  yukleniyor: boolean;
  hata: string | null;
  yenile: () => void;
}

/**
 * Veri çeken özel hook. Bağımlılıklar değişince eski isteği iptal eder (AbortController),
 * böylece hızlı ay/sayfa değişiminde eski yanıt yenisinin üstüne yazılmaz.
 */
export function useYukle<T>(getir: (signal: AbortSignal) => Promise<T>, bagimliliklar: DependencyList): YuklemeDurumu<T> {
  const [veri, setVeri] = useState<T | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<string | null>(null);
  const [sayac, setSayac] = useState(0);

  useEffect(() => {
    const denetleyici = new AbortController();
    setYukleniyor(true);
    setHata(null);
    getir(denetleyici.signal)
      .then((sonuc) => {
        setVeri(sonuc);
        setYukleniyor(false);
      })
      .catch((e: unknown) => {
        if (denetleyici.signal.aborted) return;
        setHata(e instanceof Error ? e.message : 'Bilinmeyen hata');
        setYukleniyor(false);
      });
    return () => denetleyici.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...bagimliliklar, sayac]);

  const yenile = useCallback(() => setSayac((s) => s + 1), []);
  return { veri, yukleniyor, hata, yenile };
}
