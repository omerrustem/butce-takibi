import type { ReactNode } from 'react';

export function Yukleniyor({ metin = 'Yükleniyor…' }: { metin?: string }) {
  return (
    <div className="durum durum-yukleniyor" role="status" aria-live="polite">
      <span className="donen" aria-hidden="true" />
      {metin}
    </div>
  );
}

export function HataKutusu({ mesaj, yenile }: { mesaj: string; yenile?: () => void }) {
  return (
    <div className="durum durum-hata" role="alert">
      <span>{mesaj}</span>
      {yenile && (
        <button type="button" className="dugme dugme-ince" onClick={yenile}>
          Tekrar dene
        </button>
      )}
    </div>
  );
}

export function BosDurum({ baslik, children }: { baslik: string; children?: ReactNode }) {
  return (
    <div className="durum durum-bos">
      <strong>{baslik}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}
