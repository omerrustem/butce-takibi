import { tlBicimle } from '../yardimcilar/para';

interface ButceCubuguProps {
  etiket: string;
  harcanan: number; // kuruş
  sinir: number; // kuruş
}

/** Ek kütüphane olmadan, yalnız CSS ile bütçe doluluk çubuğu. %80+ turuncu, %100+ kırmızı. */
export function ButceCubugu({ etiket, harcanan, sinir }: ButceCubuguProps) {
  const yuzde = Math.floor((harcanan * 100) / sinir); // tam sayı yüzde
  const sinif = yuzde >= 100 ? 'asildi' : yuzde >= 80 ? 'uyari' : 'normal';
  const genislik = Math.min(yuzde, 100);
  const kalan = sinir - harcanan;

  return (
    <div className="butce-cubugu">
      <div className="butce-cubugu-ust">
        <span className="butce-cubugu-etiket">{etiket}</span>
        <span className={`butce-cubugu-yuzde ${sinif}`}>%{yuzde}</span>
      </div>
      <div
        className="cubuk"
        role="progressbar"
        aria-label={`${etiket} bütçesinin yüzde ${yuzde}'i kullanıldı`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={genislik}
      >
        <div className={`cubuk-dolu ${sinif}`} style={{ width: `${genislik}%` }} />
      </div>
      <div className="butce-cubugu-alt">
        <span>
          {tlBicimle(harcanan)} / {tlBicimle(sinir)}
        </span>
        <span className={kalan < 0 ? 'metin-gider' : 'metin-soluk'}>
          {kalan < 0 ? `${tlBicimle(-kalan)} aşıldı` : `${tlBicimle(kalan)} kaldı`}
        </span>
      </div>
    </div>
  );
}
