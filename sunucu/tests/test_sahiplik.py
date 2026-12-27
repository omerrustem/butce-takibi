"""Z5: başkasının hesap, işlem, kategori ya da bütçesine her istek 404 döner."""
from tests.conftest import hesap_ac, islem_ekle


def test_baskasinin_hesabi_404(istemci, ayse, mehmet):
    hesap_id = hesap_ac(istemci, ayse)
    assert istemci.get(f"/hesaplar/{hesap_id}", headers=mehmet).status_code == 404
    yanit = istemci.put(f"/hesaplar/{hesap_id}", json={"ad": "Ele geçirildi", "tur": "nakit"}, headers=mehmet)
    assert yanit.status_code == 404
    assert istemci.delete(f"/hesaplar/{hesap_id}", headers=mehmet).status_code == 404
    assert all(h["id"] != hesap_id for h in istemci.get("/hesaplar", headers=mehmet).json())


def test_baskasinin_islemi_okunamaz_duzenlenemez_silinemez(istemci, ayse, mehmet):
    islem_id = islem_ekle(istemci, ayse, hesap_ac(istemci, ayse)).json()["id"]
    m_hesap = hesap_ac(istemci, mehmet)
    assert istemci.get(f"/islemler/{islem_id}", headers=mehmet).status_code == 404
    govde = {"hesapId": m_hesap, "kategoriId": 1, "tutarKurus": 1, "tarih": "2026-11-01", "aciklama": ""}
    assert istemci.put(f"/islemler/{islem_id}", json=govde, headers=mehmet).status_code == 404
    assert istemci.delete(f"/islemler/{islem_id}", headers=mehmet).status_code == 404
    assert istemci.get(f"/islemler/{islem_id}", headers=ayse).status_code == 200


def test_baskasinin_hesabina_islem_eklenemez(istemci, ayse, mehmet):
    ayse_hesap = hesap_ac(istemci, ayse, acilis=10_000)
    yanit = islem_ekle(istemci, mehmet, ayse_hesap, tutar=5_000)
    assert yanit.status_code == 404
    assert istemci.get(f"/hesaplar/{ayse_hesap}", headers=ayse).json()["bakiyeKurus"] == 10_000


def test_baskasinin_kategorisi_kullanilamaz(istemci, ayse, mehmet):
    kategori_id = istemci.post("/kategoriler", json={"ad": "Kitap", "tur": "gider"}, headers=ayse).json()["id"]
    yanit = islem_ekle(istemci, mehmet, hesap_ac(istemci, mehmet), kategori_id=kategori_id)
    assert yanit.status_code == 404
    assert all(k["id"] != kategori_id for k in istemci.get("/kategoriler", headers=mehmet).json())
    assert istemci.delete(f"/kategoriler/{kategori_id}", headers=mehmet).status_code == 404


def test_baskasinin_butcesi_404(istemci, ayse, mehmet):
    butce = istemci.post("/butceler", json={"kategoriId": 1, "ay": "2026-11", "sinirKurus": 100_000}, headers=ayse)
    butce_id = butce.json()["id"]
    assert istemci.get("/butceler?ay=2026-11", headers=mehmet).json() == []
    assert istemci.put(f"/butceler/{butce_id}", json={"sinirKurus": 1}, headers=mehmet).status_code == 404
    assert istemci.delete(f"/butceler/{butce_id}", headers=mehmet).status_code == 404


def test_islem_listesi_yalniz_kendi_kayitlari(istemci, ayse, mehmet):
    islem_ekle(istemci, ayse, hesap_ac(istemci, ayse), aciklama="ayse")
    islem_ekle(istemci, mehmet, hesap_ac(istemci, mehmet), aciklama="mehmet")
    kayitlar = istemci.get("/islemler", headers=mehmet).json()["kayitlar"]
    assert [k["aciklama"] for k in kayitlar] == ["mehmet"]


def test_varsayilan_kategori_kullanici_tarafindan_silinemez(istemci, ayse):
    assert istemci.delete("/kategoriler/1", headers=ayse).status_code == 403
