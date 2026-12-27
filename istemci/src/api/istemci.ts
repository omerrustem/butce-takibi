// Tüm HTTP istekleri bu tek fonksiyondan geçer: token ekleme, hata çevirme ve 401 yönetimi burada.
const API_ADRESI: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const TOKEN_ANAHTARI = 'butce-token';

export class ApiHatasi extends Error {
  durum: number;
  constructor(durum: number, mesaj: string) {
    super(mesaj);
    this.name = 'ApiHatasi';
    this.durum = durum;
  }
}

// localStorage gizli pencerede ya da engellendiğinde hata fırlatabilir; uygulama yine de çalışmalı.
export function tokenOku(): string | null {
  try {
    return localStorage.getItem(TOKEN_ANAHTARI);
  } catch {
    return null;
  }
}

export function tokenYaz(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_ANAHTARI, token);
    else localStorage.removeItem(TOKEN_ANAHTARI);
  } catch {
    /* depolama yoksa oturum yalnız bu sekmede yaşar */
  }
}

let yetkisizDinleyici: (() => void) | null = null;
export function yetkisizDinleyiciAyarla(fn: (() => void) | null): void {
  yetkisizDinleyici = fn;
}

// FastAPI hataları: { detail: "metin" } ya da doğrulama hatasında { detail: [{ msg, loc }...] }
function detayiMetneCevir(govde: unknown, durum: number): string {
  if (govde && typeof govde === 'object' && 'detail' in govde) {
    const detail = (govde as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d) => (d && typeof d === 'object' && 'msg' in d ? String((d as { msg: unknown }).msg) : ''))
        .filter(Boolean)
        .join(' • ');
    }
  }
  if (durum === 0) return 'Sunucuya ulaşılamadı. Arka ucun çalıştığından emin olun.';
  return `Beklenmeyen bir hata oluştu (${durum})`;
}

interface IstekSecenekleri {
  metot?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  govde?: unknown;
  form?: URLSearchParams;
  signal?: AbortSignal;
}

async function hamIstek(yol: string, secenekler: IstekSecenekleri = {}): Promise<Response> {
  const basliklar: Record<string, string> = {};
  const token = tokenOku();
  if (token) basliklar.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (secenekler.form) {
    body = secenekler.form; // fetch, Content-Type'ı application/x-www-form-urlencoded yapar
  } else if (secenekler.govde !== undefined) {
    basliklar['Content-Type'] = 'application/json';
    body = JSON.stringify(secenekler.govde);
  }

  let yanit: Response;
  try {
    yanit = await fetch(`${API_ADRESI}${yol}`, {
      method: secenekler.metot ?? 'GET',
      headers: basliklar,
      body,
      signal: secenekler.signal,
    });
  } catch (hata) {
    if (hata instanceof DOMException && hata.name === 'AbortError') throw hata;
    throw new ApiHatasi(0, detayiMetneCevir(null, 0));
  }

  if (!yanit.ok) {
    let govde: unknown = null;
    try {
      govde = await yanit.json();
    } catch {
      /* gövdesiz hata */
    }
    if (yanit.status === 401 && token && yetkisizDinleyici) yetkisizDinleyici();
    throw new ApiHatasi(yanit.status, detayiMetneCevir(govde, yanit.status));
  }
  return yanit;
}

export async function istekGonder<T>(yol: string, secenekler: IstekSecenekleri = {}): Promise<T> {
  const yanit = await hamIstek(yol, secenekler);
  if (yanit.status === 204) return undefined as T;
  return (await yanit.json()) as T;
}

export async function dosyaIndir(yol: string, dosyaAdi: string): Promise<void> {
  const yanit = await hamIstek(yol);
  const blob = await yanit.blob();
  const adres = URL.createObjectURL(blob);
  const baglanti = document.createElement('a');
  baglanti.href = adres;
  baglanti.download = dosyaAdi;
  baglanti.click();
  URL.revokeObjectURL(adres);
}

export function sorguDizesi(parametreler: Record<string, string | number | undefined>): string {
  // Elle birleştirmek "Yeme & İçme" gibi değerleri bozar; URLSearchParams kodlamayı doğru yapar.
  const sp = new URLSearchParams();
  for (const [anahtar, deger] of Object.entries(parametreler)) {
    if (deger !== undefined && deger !== '') sp.set(anahtar, String(deger));
  }
  const metin = sp.toString();
  return metin ? `?${metin}` : '';
}
