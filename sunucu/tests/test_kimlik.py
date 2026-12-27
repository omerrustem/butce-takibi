"""Kayıt, giriş ve rol (401/403) testleri."""
from tests.conftest import giris_yap


def test_kayit_201_ve_sifre_donmez(istemci):
    yanit = istemci.post("/auth/kayit", json={"kullaniciAdi": "zeynep", "sifre": "GucluSifre1"})
    assert yanit.status_code == 201
    govde = yanit.json()
    assert govde["kullaniciAdi"] == "zeynep" and govde["rol"] == "kullanici"
    assert "sifre" not in govde and "sifreOzeti" not in govde


def test_ayni_kullanici_adi_409(istemci, ayse):
    yanit = istemci.post("/auth/kayit", json={"kullaniciAdi": "ayse", "sifre": "BaskaSifre1"})
    assert yanit.status_code == 409


def test_kisa_sifre_422(istemci):
    yanit = istemci.post("/auth/kayit", json={"kullaniciAdi": "ali", "sifre": "123"})
    assert yanit.status_code == 422


def test_yanlis_sifre_401(istemci, ayse):
    yanit = istemci.post("/auth/token", data={"username": "ayse", "password": "yanlis-sifre"})
    assert yanit.status_code == 401


def test_giris_hiz_sinirlamasi_429(istemci, ayse):
    for _ in range(5):
        assert istemci.post("/auth/token", data={"username": "ayse", "password": "yanlis"}).status_code == 401
    assert istemci.post("/auth/token", data={"username": "ayse", "password": "yanlis"}).status_code == 429


def test_tokensiz_istek_401(istemci):
    assert istemci.get("/hesaplar").status_code == 401
    assert istemci.get("/raporlar/aylik?ay=2026-11").status_code == 401


def test_bozuk_token_401(istemci):
    assert istemci.get("/hesaplar", headers={"Authorization": "Bearer bozuk.token.degeri"}).status_code == 401


def test_ben_rotasi(istemci, ayse):
    yanit = istemci.get("/auth/ben", headers=ayse)
    assert yanit.status_code == 200 and yanit.json()["kullaniciAdi"] == "ayse"


def test_kullanici_yonetim_rotasina_403(istemci, ayse):
    assert istemci.get("/yonetim/ozet", headers=ayse).status_code == 403
    yanit = istemci.post("/yonetim/kategoriler", json={"ad": "Spor", "tur": "gider"}, headers=ayse)
    assert yanit.status_code == 403


def test_yonetici_kisisel_veriye_403(istemci, yonetici):
    # Gizlilik kararı: yönetici kullanıcıların işlemlerini göremez.
    assert istemci.get("/islemler", headers=yonetici).status_code == 403
    assert istemci.get("/hesaplar", headers=yonetici).status_code == 403


def test_kayitta_rol_secilemez(istemci):
    yanit = istemci.post("/auth/kayit", json={"kullaniciAdi": "sinsi", "sifre": "GucluSifre1", "rol": "yonetici"})
    assert yanit.status_code == 201 and yanit.json()["rol"] == "kullanici"
    basliklar = giris_yap(istemci, "sinsi", "GucluSifre1")
    assert istemci.get("/yonetim/ozet", headers=basliklar).status_code == 403
