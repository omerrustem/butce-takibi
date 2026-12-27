"""Bütçe (Z6), aylık rapor (Z7) ve yönetici testleri."""
from tests.conftest import hesap_ac, islem_ekle


def test_cift_butce_409(istemci, ayse):
    govde = {"kategoriId": 1, "ay": "2026-11", "sinirKurus": 100_000}
    assert istemci.post("/butceler", json=govde, headers=ayse).status_code == 201
    yanit = istemci.post("/butceler", json=govde, headers=ayse)
    assert yanit.status_code == 409 and "zaten" in yanit.json()["detail"]


def test_farkli_kullanicilar_ayni_butceyi_acabilir(istemci, ayse, mehmet):
    govde = {"kategoriId": 1, "ay": "2026-11", "sinirKurus": 100_000}
    assert istemci.post("/butceler", json=govde, headers=ayse).status_code == 201
    assert istemci.post("/butceler", json=govde, headers=mehmet).status_code == 201


def test_gelir_kategorisine_butce_422(istemci, ayse):
    yanit = istemci.post("/butceler", json={"kategoriId": 3, "ay": "2026-11", "sinirKurus": 1000}, headers=ayse)
    assert yanit.status_code == 422


def test_gecersiz_ay_422(istemci, ayse):
    assert istemci.get("/raporlar/aylik?ay=2026-1", headers=ayse).status_code == 422
    assert istemci.get("/raporlar/aylik?ay=2026-13", headers=ayse).status_code == 422
    assert istemci.get("/butceler?ay=kasim", headers=ayse).status_code == 422


def test_aylik_rapor_toplamlari_ve_baskasini_icermez(istemci, ayse, mehmet):
    a_hesap = hesap_ac(istemci, ayse)
    islem_ekle(istemci, ayse, a_hesap, kategori_id=3, tutar=1_000_000, tarih="2026-11-01")
    islem_ekle(istemci, ayse, a_hesap, kategori_id=1, tutar=60_000, tarih="2026-11-10")
    islem_ekle(istemci, ayse, a_hesap, kategori_id=1, tutar=25_000, tarih="2026-11-30")
    islem_ekle(istemci, ayse, a_hesap, kategori_id=1, tutar=99_999, tarih="2026-12-01")  # başka ay
    islem_ekle(istemci, mehmet, hesap_ac(istemci, mehmet), kategori_id=1, tutar=777_777, tarih="2026-11-15")
    istemci.post("/butceler", json={"kategoriId": 1, "ay": "2026-11", "sinirKurus": 100_000}, headers=ayse)

    rapor = istemci.get("/raporlar/aylik?ay=2026-11", headers=ayse).json()
    assert rapor["toplamGelirKurus"] == 1_000_000
    assert rapor["toplamGiderKurus"] == 85_000
    assert rapor["netKurus"] == 915_000
    market = next(k for k in rapor["kategoriler"] if k["kategoriId"] == 1)
    assert market["toplamKurus"] == 85_000 and market["sinirKurus"] == 100_000


def test_butce_listesi_harcanan_tutari_dondurur(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    istemci.post("/butceler", json={"kategoriId": 1, "ay": "2026-11", "sinirKurus": 100_000}, headers=ayse)
    islem_ekle(istemci, ayse, hesap_id, kategori_id=1, tutar=85_000, tarih="2026-11-12")
    butce = istemci.get("/butceler?ay=2026-11", headers=ayse).json()[0]
    assert butce["harcananKurus"] == 85_000
    islem_ekle(istemci, ayse, hesap_id, kategori_id=1, tutar=20_000, tarih="2026-11-13")
    assert istemci.get("/butceler?ay=2026-11", headers=ayse).json()[0]["harcananKurus"] == 105_000


def test_yonetici_varsayilan_kategori_ekler_ve_ozet_gorur(istemci, yonetici, ayse):
    yanit = istemci.post("/yonetim/kategoriler", json={"ad": "Spor", "tur": "gider"}, headers=yonetici)
    assert yanit.status_code == 201 and yanit.json()["varsayilan"] is True
    assert any(k["ad"] == "Spor" for k in istemci.get("/kategoriler", headers=ayse).json())
    ozet = istemci.get("/yonetim/ozet", headers=yonetici).json()
    assert ozet["kullaniciSayisi"] == 1 and ozet["varsayilanKategoriSayisi"] == 4
    assert set(ozet) == {"kullaniciSayisi", "hesapSayisi", "islemSayisi", "butceSayisi", "varsayilanKategoriSayisi"}


def test_yonetici_kullanici_kategorisini_duzenleyemez(istemci, yonetici, ayse):
    kategori_id = istemci.post("/kategoriler", json={"ad": "Kitap", "tur": "gider"}, headers=ayse).json()["id"]
    yanit = istemci.put(f"/yonetim/kategoriler/{kategori_id}", json={"ad": "X", "tur": "gider"}, headers=yonetici)
    assert yanit.status_code == 404
