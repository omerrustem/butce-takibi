// Sunucunun camelCase JSON yanıtlarıyla birebir eşleşen tipler.
export type Rol = 'kullanici' | 'yonetici';
export type HesapTuru = 'nakit' | 'banka' | 'kredi';
export type IslemTuru = 'gelir' | 'gider';

export interface Kullanici {
  id: number;
  kullaniciAdi: string;
  rol: Rol;
}

export interface Hesap {
  id: number;
  ad: string;
  tur: HesapTuru;
  acilisKurus: number;
  bakiyeKurus: number;
}

export interface HesapGirdi {
  ad: string;
  tur: HesapTuru;
  acilisKurus: number;
}

export interface Kategori {
  id: number;
  ad: string;
  tur: IslemTuru;
  varsayilan: boolean;
}

export interface KategoriGirdi {
  ad: string;
  tur: IslemTuru;
}

export interface Islem {
  id: number;
  hesapId: number;
  hesapAd: string;
  kategoriId: number;
  kategoriAd: string;
  tur: IslemTuru;
  tutarKurus: number;
  tarih: string;
  aciklama: string;
}

export interface IslemGirdi {
  hesapId: number;
  kategoriId: number;
  tutarKurus: number;
  tarih: string;
  aciklama: string;
}

export interface IslemSayfasi {
  kayitlar: Islem[];
  toplam: number;
  sayfa: number;
  boyut: number;
}

export interface IslemSuzgeci {
  baslangic?: string;
  bitis?: string;
  hesapId?: string;
  kategoriId?: string;
  tur?: string;
  sayfa: number;
  boyut: number;
}

export interface Butce {
  id: number;
  kategoriId: number;
  kategoriAd: string;
  ay: string;
  sinirKurus: number;
  harcananKurus: number;
}

export interface KategoriToplami {
  kategoriId: number;
  kategoriAd: string;
  tur: IslemTuru;
  toplamKurus: number;
  sinirKurus: number | null;
}

export interface AylikRapor {
  ay: string;
  toplamGelirKurus: number;
  toplamGiderKurus: number;
  netKurus: number;
  kategoriler: KategoriToplami[];
}

export interface YonetimOzeti {
  kullaniciSayisi: number;
  hesapSayisi: number;
  islemSayisi: number;
  butceSayisi: number;
  varsayilanKategoriSayisi: number;
}
