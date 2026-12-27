import { dosyaIndir, istekGonder, sorguDizesi } from './istemci';
import type {
  AylikRapor, Butce, Hesap, HesapGirdi, Islem, IslemGirdi, IslemSayfasi, IslemSuzgeci,
  Kategori, KategoriGirdi, Kullanici, YonetimOzeti,
} from '../tipler';

// ---- Kimlik
export const kayitOl = (kullaniciAdi: string, sifre: string) =>
  istekGonder<Kullanici>('/auth/kayit', { metot: 'POST', govde: { kullaniciAdi, sifre } });

export const tokenAl = (kullaniciAdi: string, sifre: string) =>
  istekGonder<{ access_token: string; token_type: string }>('/auth/token', {
    metot: 'POST',
    form: new URLSearchParams({ username: kullaniciAdi, password: sifre }),
  });

export const beniGetir = (signal?: AbortSignal) => istekGonder<Kullanici>('/auth/ben', { signal });

// ---- Hesaplar
export const hesaplariGetir = (signal?: AbortSignal) => istekGonder<Hesap[]>('/hesaplar', { signal });
export const hesapEkle = (veri: HesapGirdi) => istekGonder<Hesap>('/hesaplar', { metot: 'POST', govde: veri });
export const hesapGuncelle = (id: number, veri: HesapGirdi) =>
  istekGonder<Hesap>(`/hesaplar/${id}`, { metot: 'PUT', govde: veri });
export const hesapSil = (id: number) => istekGonder<void>(`/hesaplar/${id}`, { metot: 'DELETE' });

// ---- Kategoriler
export const kategorileriGetir = (signal?: AbortSignal) => istekGonder<Kategori[]>('/kategoriler', { signal });
export const kategoriEkle = (veri: KategoriGirdi) =>
  istekGonder<Kategori>('/kategoriler', { metot: 'POST', govde: veri });
export const kategoriSil = (id: number) => istekGonder<void>(`/kategoriler/${id}`, { metot: 'DELETE' });

// ---- İşlemler
export const islemleriGetir = (s: IslemSuzgeci, signal?: AbortSignal) =>
  istekGonder<IslemSayfasi>(`/islemler${sorguDizesi({ ...s })}`, { signal });
export const islemGetir = (id: number, signal?: AbortSignal) => istekGonder<Islem>(`/islemler/${id}`, { signal });
export const islemEkle = (veri: IslemGirdi) => istekGonder<Islem>('/islemler', { metot: 'POST', govde: veri });
export const islemGuncelle = (id: number, veri: IslemGirdi) =>
  istekGonder<Islem>(`/islemler/${id}`, { metot: 'PUT', govde: veri });
export const islemSil = (id: number) => istekGonder<void>(`/islemler/${id}`, { metot: 'DELETE' });
export const islemleriCsvIndir = () => dosyaIndir('/islemler/disa-aktar', 'islemler.csv');

// ---- Bütçeler ve rapor
export const butceleriGetir = (ay: string, signal?: AbortSignal) =>
  istekGonder<Butce[]>(`/butceler${sorguDizesi({ ay })}`, { signal });
export const butceEkle = (veri: { kategoriId: number; ay: string; sinirKurus: number }) =>
  istekGonder<Butce>('/butceler', { metot: 'POST', govde: veri });
export const butceGuncelle = (id: number, sinirKurus: number) =>
  istekGonder<Butce>(`/butceler/${id}`, { metot: 'PUT', govde: { sinirKurus } });
export const butceSil = (id: number) => istekGonder<void>(`/butceler/${id}`, { metot: 'DELETE' });
export const aylikRaporGetir = (ay: string, signal?: AbortSignal) =>
  istekGonder<AylikRapor>(`/raporlar/aylik${sorguDizesi({ ay })}`, { signal });

// ---- Yönetim
export const yonetimOzetiGetir = (signal?: AbortSignal) => istekGonder<YonetimOzeti>('/yonetim/ozet', { signal });
export const varsayilanKategorileriGetir = (signal?: AbortSignal) =>
  istekGonder<Kategori[]>('/yonetim/kategoriler', { signal });
export const varsayilanKategoriEkle = (veri: KategoriGirdi) =>
  istekGonder<Kategori>('/yonetim/kategoriler', { metot: 'POST', govde: veri });
export const varsayilanKategoriGuncelle = (id: number, veri: KategoriGirdi) =>
  istekGonder<Kategori>(`/yonetim/kategoriler/${id}`, { metot: 'PUT', govde: veri });
