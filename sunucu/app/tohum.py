"""Tohum verisi: `python -m app.tohum` veritabanını sıfırlar ve örnek veriyi yükler.

Hesaplar (şifreler yalnız yerel geliştirme içindir):
  yonetici / Yonetici123   (rol: yonetici)
  ayse     / Ayse12345     (rol: kullanici, örnek verili)
  mehmet   / Mehmet12345   (rol: kullanici, az veri — gizlilik denemesi için)
"""
from datetime import date

from app.guvenlik import sifre_ozetle
from app.modeller import Butce, Hesap, Islem, Kategori, Kullanici
from app.veritabani import Base, OturumUretici, motor

VARSAYILAN_KATEGORILER = [
    ("Market", "gider"), ("Ulaşım", "gider"), ("Kira", "gider"), ("Faturalar", "gider"),
    ("Yeme-İçme", "gider"), ("Eğlence", "gider"), ("Sağlık", "gider"), ("Eğitim", "gider"),
    ("Maaş", "gelir"), ("Burs", "gelir"), ("Diğer Gelir", "gelir"),
]


def _onceki_ay(gun: date) -> str:
    yil, ay = (gun.year, gun.month - 1) if gun.month > 1 else (gun.year - 1, 12)
    return f"{yil}-{ay:02d}"


def tohumla() -> None:
    Base.metadata.drop_all(motor)
    Base.metadata.create_all(motor)

    bugun = date.today()
    bu_ay = f"{bugun.year}-{bugun.month:02d}"
    gecen_ay = _onceki_ay(bugun)

    with OturumUretici() as db:
        yonetici = Kullanici(kullanici_adi="yonetici", sifre_ozeti=sifre_ozetle("Yonetici123"), rol="yonetici")
        ayse = Kullanici(kullanici_adi="ayse", sifre_ozeti=sifre_ozetle("Ayse12345"), rol="kullanici")
        mehmet = Kullanici(kullanici_adi="mehmet", sifre_ozeti=sifre_ozetle("Mehmet12345"), rol="kullanici")
        db.add_all([yonetici, ayse, mehmet])

        k = {ad: Kategori(kullanici_id=None, ad=ad, tur=tur) for ad, tur in VARSAYILAN_KATEGORILER}
        db.add_all(k.values())
        db.flush()

        kitap = Kategori(kullanici_id=ayse.id, ad="Kitap", tur="gider")
        db.add(kitap)

        nakit = Hesap(kullanici_id=ayse.id, ad="Cüzdan", tur="nakit", acilis_kurus=200_000)
        banka = Hesap(kullanici_id=ayse.id, ad="Ziraat Vadesiz", tur="banka", acilis_kurus=1_250_000)
        kredi = Hesap(kullanici_id=ayse.id, ad="Kredi Kartı", tur="kredi", acilis_kurus=0)
        m_banka = Hesap(kullanici_id=mehmet.id, ad="Mehmet Banka", tur="banka", acilis_kurus=300_000)
        db.add_all([nakit, banka, kredi, m_banka])
        db.flush()

        def islem(kul, hesap, kat, kurus, ay, gun, aciklama=""):
            db.add(Islem(kullanici_id=kul.id, hesap_id=hesap.id, kategori_id=kat.id,
                         tutar_kurus=kurus, tarih=f"{ay}-{gun:02d}", aciklama=aciklama))

        for ay in (gecen_ay, bu_ay):
            islem(ayse, banka, k["Burs"], 300_000, ay, 1, "KYK bursu")
            islem(ayse, banka, k["Maaş"], 1_200_000, ay, 5, "Yarı zamanlı iş")
            islem(ayse, banka, k["Kira"], 750_000, ay, 3, "Yurt / ev kirası")
            islem(ayse, banka, k["Faturalar"], 85_050, ay, 10, "Elektrik + internet")
        # Geçen ay
        islem(ayse, kredi, k["Market"], 210_000, gecen_ay, 7, "Haftalık alışveriş")
        islem(ayse, nakit, k["Ulaşım"], 45_000, gecen_ay, 9, "Kentkart dolum")
        islem(ayse, kredi, k["Eğlence"], 60_000, gecen_ay, 20, "Sinema")
        # Bu ay: Market %85 (turuncu), Yeme-İçme %105 (kırmızı), Ulaşım %40 (normal)
        gun = min(bugun.day, 28)
        islem(ayse, kredi, k["Market"], 50_000, bu_ay, 1, "Market")
        islem(ayse, kredi, k["Market"], 35_000, bu_ay, max(1, gun - 1), "Manav")
        islem(ayse, nakit, k["Ulaşım"], 20_000, bu_ay, 2, "Kentkart dolum")
        islem(ayse, nakit, k["Yeme-İçme"], 42_000, bu_ay, 4, "Kafe")
        islem(ayse, kredi, k["Yeme-İçme"], 21_000, bu_ay, gun, "Akşam yemeği")
        islem(ayse, nakit, kitap, 32_550, bu_ay, 6, "Ders kitabı")
        islem(mehmet, m_banka, k["Market"], 99_900, bu_ay, 3, "Mehmet'in gizli harcaması")

        db.add_all([
            Butce(kullanici_id=ayse.id, kategori_id=k["Market"].id, ay=bu_ay, sinir_kurus=100_000),
            Butce(kullanici_id=ayse.id, kategori_id=k["Yeme-İçme"].id, ay=bu_ay, sinir_kurus=60_000),
            Butce(kullanici_id=ayse.id, kategori_id=k["Ulaşım"].id, ay=bu_ay, sinir_kurus=50_000),
            Butce(kullanici_id=ayse.id, kategori_id=k["Market"].id, ay=gecen_ay, sinir_kurus=200_000),
            Butce(kullanici_id=mehmet.id, kategori_id=k["Market"].id, ay=bu_ay, sinir_kurus=150_000),
        ])
        db.commit()

    print("Tohum verisi yüklendi.")
    print("  yonetici / Yonetici123  (yonetici)")
    print("  ayse     / Ayse12345    (kullanici, örnek verili)")
    print("  mehmet   / Mehmet12345  (kullanici)")


if __name__ == "__main__":
    tohumla()
