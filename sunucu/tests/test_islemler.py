"""İşlem, hesap bakiyesi, süzgeç ve sayfalama testleri."""
from tests.conftest import hesap_ac, islem_ekle


def test_islem_201_ve_bakiye_sunucuda_hesaplanir(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse, acilis=100_000)
    assert islem_ekle(istemci, ayse, hesap_id, kategori_id=3, tutar=50_000).status_code == 201  # gelir
    assert islem_ekle(istemci, ayse, hesap_id, kategori_id=1, tutar=12_050).status_code == 201  # gider
    assert istemci.get(f"/hesaplar/{hesap_id}", headers=ayse).json()["bakiyeKurus"] == 137_950


def test_sifir_ve_negatif_tutar_422(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    assert islem_ekle(istemci, ayse, hesap_id, tutar=0).status_code == 422
    assert islem_ekle(istemci, ayse, hesap_id, tutar=-500).status_code == 422


def test_gecersiz_tarih_422(istemci, ayse):
    assert islem_ekle(istemci, ayse, hesap_ac(istemci, ayse), tarih="2026-02-30").status_code == 422


def test_olmayan_hesap_ve_kategori_404(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    assert islem_ekle(istemci, ayse, 9999).status_code == 404
    assert islem_ekle(istemci, ayse, hesap_id, kategori_id=9999).status_code == 404


def test_islem_guncelle_ve_sil(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    islem_id = islem_ekle(istemci, ayse, hesap_id, tutar=1000).json()["id"]
    govde = {"hesapId": hesap_id, "kategoriId": 2, "tutarKurus": 2500, "tarih": "2026-11-11", "aciklama": "Taksi"}
    yanit = istemci.put(f"/islemler/{islem_id}", json=govde, headers=ayse)
    assert yanit.status_code == 200
    assert yanit.json()["kategoriAd"] == "Ulaşım" and yanit.json()["tutarKurus"] == 2500
    assert istemci.delete(f"/islemler/{islem_id}", headers=ayse).status_code == 204
    assert istemci.get(f"/islemler/{islem_id}", headers=ayse).status_code == 404


def test_suzgecler_ve_tarih_sirasi(istemci, ayse):
    banka = hesap_ac(istemci, ayse, ad="Banka")
    nakit = hesap_ac(istemci, ayse, ad="Nakit")
    islem_ekle(istemci, ayse, banka, kategori_id=1, tarih="2026-10-30")
    islem_ekle(istemci, ayse, banka, kategori_id=3, tarih="2026-11-05")
    islem_ekle(istemci, ayse, nakit, kategori_id=2, tarih="2026-11-20")

    kasim = istemci.get("/islemler?baslangic=2026-11-01&bitis=2026-11-30", headers=ayse).json()
    assert [k["tarih"] for k in kasim["kayitlar"]] == ["2026-11-20", "2026-11-05"]  # yeniden eskiye
    assert istemci.get(f"/islemler?hesapId={nakit}", headers=ayse).json()["toplam"] == 1
    assert istemci.get("/islemler?kategoriId=1", headers=ayse).json()["toplam"] == 1
    gelirler = istemci.get("/islemler?tur=gelir", headers=ayse).json()["kayitlar"]
    assert len(gelirler) == 1 and gelirler[0]["tur"] == "gelir"


def test_sayfalama(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    for gun in range(1, 8):
        islem_ekle(istemci, ayse, hesap_id, tarih=f"2026-11-{gun:02d}")
    s1 = istemci.get("/islemler?sayfa=1&boyut=3", headers=ayse).json()
    s3 = istemci.get("/islemler?sayfa=3&boyut=3", headers=ayse).json()
    assert s1["toplam"] == 7 and len(s1["kayitlar"]) == 3 and s1["kayitlar"][0]["tarih"] == "2026-11-07"
    assert len(s3["kayitlar"]) == 1 and s3["kayitlar"][0]["tarih"] == "2026-11-01"
    assert istemci.get("/islemler?boyut=500", headers=ayse).status_code == 422


def test_hesap_silinince_islemleri_silinir(istemci, ayse):
    hesap_id = hesap_ac(istemci, ayse)
    islem_ekle(istemci, ayse, hesap_id)
    assert istemci.delete(f"/hesaplar/{hesap_id}", headers=ayse).status_code == 204
    assert istemci.get("/islemler", headers=ayse).json()["toplam"] == 0


def test_kullanimdaki_kategori_silinemez_409(istemci, ayse):
    kategori_id = istemci.post("/kategoriler", json={"ad": "Kitap", "tur": "gider"}, headers=ayse).json()["id"]
    islem_ekle(istemci, ayse, hesap_ac(istemci, ayse), kategori_id=kategori_id)
    assert istemci.delete(f"/kategoriler/{kategori_id}", headers=ayse).status_code == 409


def test_ayni_adli_kategori_409(istemci, ayse):
    assert istemci.post("/kategoriler", json={"ad": "market", "tur": "gider"}, headers=ayse).status_code == 409


def test_csv_disa_aktarma(istemci, ayse):
    islem_ekle(istemci, ayse, hesap_ac(istemci, ayse), tutar=12_050, aciklama="Süt")
    yanit = istemci.get("/islemler/disa-aktar", headers=ayse)
    assert yanit.status_code == 200 and yanit.headers["content-type"].startswith("text/csv")
    assert "120,50" in yanit.text and "Süt" in yanit.text
