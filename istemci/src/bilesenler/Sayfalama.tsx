interface SayfalamaProps {
  sayfa: number;
  boyut: number;
  toplam: number;
  degistir: (sayfa: number) => void;
}

export function Sayfalama({ sayfa, boyut, toplam, degistir }: SayfalamaProps) {
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / boyut));
  return (
    <nav className="sayfalama" aria-label="Sayfalama">
      <button type="button" className="dugme dugme-ince" disabled={sayfa <= 1} onClick={() => degistir(sayfa - 1)}>
        ‹ Önceki
      </button>
      <span>
        Sayfa {sayfa} / {sayfaSayisi} <span className="metin-soluk">({toplam} kayıt)</span>
      </span>
      <button
        type="button"
        className="dugme dugme-ince"
        disabled={sayfa >= sayfaSayisi}
        onClick={() => degistir(sayfa + 1)}
      >
        Sonraki ›
      </button>
    </nav>
  );
}
