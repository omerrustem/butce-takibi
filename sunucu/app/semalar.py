"""Pydantic 2 girdi/çıktı modelleri. JSON alan adları camelCase'tir (kullaniciAdi, tutarKurus...)."""
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class TabanModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


def _tarih_dogrula(deger: str) -> str:
    try:
        date.fromisoformat(deger)
    except ValueError:
        raise ValueError("Tarih YYYY-AA-GG biçiminde geçerli bir tarih olmalı") from None
    return deger


# ---------- Kimlik ----------
class KayitGirdi(TabanModel):
    kullanici_adi: str = Field(min_length=3, max_length=50, pattern=r"^[A-Za-z0-9_.-]+$")
    sifre: str = Field(min_length=8, max_length=72)  # bcrypt en fazla 72 bayt işler


class KullaniciCikti(TabanModel):
    id: int
    kullanici_adi: str
    rol: str


class TokenCikti(BaseModel):
    # OAuth2 standardı gereği bu yanıt snake_case kalır.
    access_token: str
    token_type: str = "bearer"


# ---------- Hesap ----------
HesapTuru = Literal["nakit", "banka", "kredi"]


class HesapGirdi(TabanModel):
    ad: str = Field(min_length=1, max_length=60)
    tur: HesapTuru
    acilis_kurus: int = Field(default=0, ge=-10**12, le=10**12)  # kredi kartı borçla açılabilir


class HesapCikti(TabanModel):
    id: int
    ad: str
    tur: str
    acilis_kurus: int
    bakiye_kurus: int


# ---------- Kategori ----------
KategoriTuru = Literal["gelir", "gider"]


class KategoriGirdi(TabanModel):
    ad: str = Field(min_length=1, max_length=50)
    tur: KategoriTuru


class KategoriCikti(TabanModel):
    id: int
    ad: str
    tur: str
    varsayilan: bool


# ---------- İşlem ----------
class IslemGirdi(TabanModel):
    hesap_id: int
    kategori_id: int
    tutar_kurus: int = Field(gt=0, le=10**12)
    tarih: str = Field(min_length=10, max_length=10)
    aciklama: str = Field(default="", max_length=200)

    _tarih = field_validator("tarih")(_tarih_dogrula)


class IslemCikti(TabanModel):
    id: int
    hesap_id: int
    hesap_ad: str
    kategori_id: int
    kategori_ad: str
    tur: str
    tutar_kurus: int
    tarih: str
    aciklama: str


class IslemSayfasi(TabanModel):
    kayitlar: list[IslemCikti]
    toplam: int
    sayfa: int
    boyut: int


# ---------- Bütçe ----------
class ButceGirdi(TabanModel):
    kategori_id: int
    ay: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    sinir_kurus: int = Field(gt=0, le=10**12)


class ButceGuncelle(TabanModel):
    sinir_kurus: int = Field(gt=0, le=10**12)


class ButceCikti(TabanModel):
    id: int
    kategori_id: int
    kategori_ad: str
    ay: str
    sinir_kurus: int
    harcanan_kurus: int = 0


# ---------- Rapor ----------
class KategoriToplami(TabanModel):
    kategori_id: int
    kategori_ad: str
    tur: str
    toplam_kurus: int
    sinir_kurus: int | None = None


class AylikRapor(TabanModel):
    ay: str
    toplam_gelir_kurus: int
    toplam_gider_kurus: int
    net_kurus: int
    kategoriler: list[KategoriToplami]


# ---------- Yönetim ----------
class YonetimOzeti(TabanModel):
    kullanici_sayisi: int
    hesap_sayisi: int
    islem_sayisi: int
    butce_sayisi: int
    varsayilan_kategori_sayisi: int
