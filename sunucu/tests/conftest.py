"""Ortak test düzeneği: her test boş, bellek içi bir SQLite veritabanıyla başlar."""
import os

os.environ.setdefault("SECRET_KEY", "test-icin-gizli-anahtar-en-az-32-karakter-uzunlugunda")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.guvenlik import sifre_ozetle
from app.main import app
from app.modeller import Kategori, Kullanici
from app.rotalar import auth
from app.veritabani import Base, get_db


@pytest.fixture
def db_oturumu():
    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(motor)
    Uretici = sessionmaker(bind=motor, autoflush=False, expire_on_commit=False)
    yield Uretici
    Base.metadata.drop_all(motor)


@pytest.fixture
def istemci(db_oturumu):
    def _get_db():
        db = db_oturumu()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _get_db
    auth._basarisiz_denemeler.clear()
    with db_oturumu() as db:
        db.add(Kullanici(kullanici_adi="yonetici", sifre_ozeti=sifre_ozetle("Yonetici123"), rol="yonetici"))
        db.add_all([
            Kategori(kullanici_id=None, ad="Market", tur="gider"),   # id=1
            Kategori(kullanici_id=None, ad="Ulaşım", tur="gider"),   # id=2
            Kategori(kullanici_id=None, ad="Maaş", tur="gelir"),     # id=3
        ])
        db.commit()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def giris_yap(istemci: TestClient, kullanici_adi: str, sifre: str) -> dict[str, str]:
    yanit = istemci.post("/auth/token", data={"username": kullanici_adi, "password": sifre})
    assert yanit.status_code == 200, yanit.text
    return {"Authorization": f"Bearer {yanit.json()['access_token']}"}


def kayit_ve_giris(istemci: TestClient, kullanici_adi: str) -> dict[str, str]:
    sifre = "GucluSifre1"
    yanit = istemci.post("/auth/kayit", json={"kullaniciAdi": kullanici_adi, "sifre": sifre})
    assert yanit.status_code == 201, yanit.text
    return giris_yap(istemci, kullanici_adi, sifre)


@pytest.fixture
def ayse(istemci):
    return kayit_ve_giris(istemci, "ayse")


@pytest.fixture
def mehmet(istemci):
    return kayit_ve_giris(istemci, "mehmet")


@pytest.fixture
def yonetici(istemci):
    return giris_yap(istemci, "yonetici", "Yonetici123")


def hesap_ac(istemci, basliklar, ad="Banka", acilis=0) -> int:
    yanit = istemci.post("/hesaplar", json={"ad": ad, "tur": "banka", "acilisKurus": acilis}, headers=basliklar)
    assert yanit.status_code == 201, yanit.text
    return yanit.json()["id"]


def islem_ekle(istemci, basliklar, hesap_id, kategori_id=1, tutar=1000, tarih="2026-11-10", aciklama=""):
    return istemci.post(
        "/islemler",
        json={"hesapId": hesap_id, "kategoriId": kategori_id, "tutarKurus": tutar, "tarih": tarih, "aciklama": aciklama},
        headers=basliklar,
    )
