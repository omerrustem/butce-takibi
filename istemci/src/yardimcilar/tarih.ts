// Tarihler sunucuyla ISO metni olarak gider gelir ("2026-11-23", ay için "2026-11").
// toISOString() UTC'ye çevirdiği için gece yarısı yanlış güne kayar; yerel bileşenleri kullanıyoruz.

const iki = (n: number) => String(n).padStart(2, '0');

export function bugun(): string {
  const d = new Date();
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}

export function buAy(): string {
  return bugun().slice(0, 7);
}

export function ayGecerliMi(ay: string | null): ay is string {
  return !!ay && /^\d{4}-(0[1-9]|1[0-2])$/.test(ay);
}

export function ayKaydir(ay: string, fark: number): string {
  const [yil, a] = ay.split('-').map(Number);
  const d = new Date(yil, a - 1 + fark, 1);
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}`;
}

export function ayAdi(ay: string): string {
  const [yil, a] = ay.split('-').map(Number);
  return new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(yil, a - 1, 1));
}

export function tarihBicimle(iso: string): string {
  const [yil, ay, gun] = iso.split('-');
  return `${gun}.${ay}.${yil}`;
}
