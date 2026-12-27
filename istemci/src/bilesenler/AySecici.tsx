import { ayAdi, ayGecerliMi, ayKaydir } from '../yardimcilar/tarih';

export function AySecici({ ay, degistir }: { ay: string; degistir: (yeni: string) => void }) {
  return (
    <div className="ay-secici">
      <button type="button" className="dugme dugme-ince" onClick={() => degistir(ayKaydir(ay, -1))} aria-label="Önceki ay">
        ‹
      </button>
      <label className="ay-secici-etiket">
        <span className="gorunmez">Ay seçin</span>
        <input
          type="month"
          value={ay}
          onChange={(e) => ayGecerliMi(e.target.value) && degistir(e.target.value)}
        />
        <span className="ay-secici-ad" aria-hidden="true">
          {ayAdi(ay)}
        </span>
      </label>
      <button type="button" className="dugme dugme-ince" onClick={() => degistir(ayKaydir(ay, 1))} aria-label="Sonraki ay">
        ›
      </button>
    </div>
  );
}
