// Para her yerde kuruş cinsinden tam sayıdır; yalnız ekranda TL'ye çevrilir.

/**
 * Türkçe tutar metnini kuruşa çevirir: "12,50" → 1250, "12,5" → 1250, "1200" → 120000.
 * Binlik ayracı ("1.200,50") ve nokta ondalığı kabul edilmez, belirsizlik yaratır.
 * Geçersiz, sıfır ya da negatif girişte null döner.
 */
export function kurusaCevir(metin: string): number | null {
  const temiz = metin.trim();
  const eslesme = /^(\d{1,10})(?:,(\d{1,2}))?$/.exec(temiz);
  if (!eslesme) return null;
  const tl = Number(eslesme[1]);
  const kurus = Number((eslesme[2] ?? '').padEnd(2, '0'));
  const toplam = tl * 100 + kurus;
  return toplam > 0 && Number.isSafeInteger(toplam) ? toplam : null;
}

/** Hesap açılış bakiyesi gibi negatif olabilen ve sıfıra izin veren alanlar için. */
export function isaretliKurusaCevir(metin: string): number | null {
  const temiz = metin.trim();
  if (temiz === '' || temiz === '0') return 0;
  const negatif = temiz.startsWith('-');
  const deger = kurusaCevir(negatif ? temiz.slice(1) : temiz);
  if (deger === null) return /^-?0(,0{1,2})?$/.test(temiz) ? 0 : null;
  return negatif ? -deger : deger;
}

/** 123450 → "1.234,50 TL", -5 → "-0,05 TL" */
export function tlBicimle(kurus: number): string {
  const isaret = kurus < 0 ? '-' : '';
  const mutlak = Math.abs(kurus);
  const tl = Math.floor(mutlak / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const kurusKismi = String(mutlak % 100).padStart(2, '0');
  return `${isaret}${tl},${kurusKismi} TL`;
}

/** Düzenleme formunu doldurmak için: 123450 → "1234,50" (binlik ayracı yok). */
export function kurusuMetne(kurus: number): string {
  const isaret = kurus < 0 ? '-' : '';
  const mutlak = Math.abs(kurus);
  return `${isaret}${Math.floor(mutlak / 100)},${String(mutlak % 100).padStart(2, '0')}`;
}
