"""Kişisel verinin tamamına erişen veri katmanı.

ButceServisi isteği yapan kullanıcının kimliğiyle kurulur ve her sorgu kendiliğinden
o kullanıcıya süzülür. Başkasına ait bir kayıt "yok" sayılır ve 404 döner: "5 numaralı
işlem var ama senin değil" demek bile bilgi sızdırır.
"""
from typing import Annotated

from fastapi import Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app import semalar
from app.guvenlik import kullanici_gerekli
from app.modeller import Butce, Hesap, Islem, Kategori, Kullanici
from app.veritabani import get_db


def ay_dogrula(ay: str) -> None:
    try:
        if len(ay) != 7 or ay[4] != "-" or not 1 <= int(ay[5:]) <= 12:
            raise ValueError
        int(ay[:4])
    except ValueError:
        raise HTTPException(status_code=422, detail="Ay biçimi YYYY-AA olmalı") from None


def ay_araligi(ay: str) -> tuple[str, str]:
    # ISO tarihleri metin olarak alfabetik karşılaştırıldığında zaman sırası korunur.
    return f"{ay}-01", f"{ay}-31"


class ButceServisi:
    def __init__(self, db: Session, kullanici_id: int) -> None:
        self.db = db
        self.kullanici_id = kullanici_id

    # ------------------------------------------------------------------ yardımcılar
    def _hesap(self, hesap_id: int) -> Hesap:
        hesap = self.db.get(Hesap, hesap_id)
        if hesap is None or hesap.kullanici_id != self.kullanici_id:
            raise HTTPException(status_code=404, detail="Hesap bulunamadı")
        return hesap

    def _gorunur_kategori(self, kategori_id: int) -> Kategori:
        """Kullanıcının kendi kategorisi ya da varsayılan (kullanici_id boş) kategori."""
        kategori = self.db.get(Kategori, kategori_id)
        if kategori is None or kategori.kullanici_id not in (None, self.kullanici_id):
            raise HTTPException(status_code=404, detail="Kategori bulunamadı")
        return kategori

    def _kendi_kategorisi(self, kategori_id: int) -> Kategori:
        kategori = self._gorunur_kategori(kategori_id)
        if kategori.kullanici_id is None:
            raise HTTPException(status_code=403, detail="Varsayılan kategoriler değiştirilemez")
        return kategori

    def _islem(self, islem_id: int) -> Islem:
        islem = self.db.get(Islem, islem_id)
        if islem is None or islem.kullanici_id != self.kullanici_id:
            raise HTTPException(status_code=404, detail="İşlem bulunamadı")
        return islem

    def _butce(self, butce_id: int) -> Butce:
        butce = self.db.get(Butce, butce_id)
        if butce is None or butce.kullanici_id != self.kullanici_id:
            raise HTTPException(status_code=404, detail="Bütçe bulunamadı")
        return butce

    def _kaydet(self, cakisma_mesaji: str = "Kayıt çakışması") -> None:
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail=cakisma_mesaji) from None

    # ------------------------------------------------------------------ hesaplar
    def _bakiye_haritasi(self) -> dict[int, int]:
        """Her hesabın gelir − gider farkı. Bakiye istemciye bırakılmaz, sunucuda hesaplanır."""
        stmt = (
            select(Islem.hesap_id, Kategori.tur, func.sum(Islem.tutar_kurus))
            .join(Kategori, Islem.kategori_id == Kategori.id)
            .where(Islem.kullanici_id == self.kullanici_id)
            .group_by(Islem.hesap_id, Kategori.tur)
        )
        harita: dict[int, int] = {}
        for hesap_id, tur, toplam in self.db.execute(stmt):
            isaret = 1 if tur == "gelir" else -1
            harita[hesap_id] = harita.get(hesap_id, 0) + isaret * int(toplam)
        return harita

    def _hesap_cikti(self, hesap: Hesap, harita: dict[int, int]) -> semalar.HesapCikti:
        return semalar.HesapCikti(
            id=hesap.id, ad=hesap.ad, tur=hesap.tur, acilis_kurus=hesap.acilis_kurus,
            bakiye_kurus=hesap.acilis_kurus + harita.get(hesap.id, 0),
        )

    def hesaplari_listele(self) -> list[semalar.HesapCikti]:
        stmt = select(Hesap).where(Hesap.kullanici_id == self.kullanici_id).order_by(Hesap.id)
        harita = self._bakiye_haritasi()
        return [self._hesap_cikti(h, harita) for h in self.db.execute(stmt).scalars()]

    def hesap_getir(self, hesap_id: int) -> semalar.HesapCikti:
        return self._hesap_cikti(self._hesap(hesap_id), self._bakiye_haritasi())

    def hesap_ekle(self, veri: semalar.HesapGirdi) -> semalar.HesapCikti:
        hesap = Hesap(kullanici_id=self.kullanici_id, **veri.model_dump())
        self.db.add(hesap)
        self._kaydet()
        return self.hesap_getir(hesap.id)

    def hesap_guncelle(self, hesap_id: int, veri: semalar.HesapGirdi) -> semalar.HesapCikti:
        hesap = self._hesap(hesap_id)
        for alan, deger in veri.model_dump().items():
            setattr(hesap, alan, deger)
        self._kaydet()
        return self.hesap_getir(hesap.id)

    def hesap_sil(self, hesap_id: int) -> None:
        self.db.delete(self._hesap(hesap_id))  # işlemleri cascade ile silinir
        self._kaydet()

    # ------------------------------------------------------------------ kategoriler
    def kategorileri_listele(self) -> list[semalar.KategoriCikti]:
        stmt = (
            select(Kategori)
            .where(or_(Kategori.kullanici_id.is_(None), Kategori.kullanici_id == self.kullanici_id))
            .order_by(Kategori.tur, Kategori.ad)
        )
        return [kategori_cikti(k) for k in self.db.execute(stmt).scalars()]

    def _ayni_ad_var_mi(self, ad: str, tur: str, haric_id: int | None = None) -> bool:
        stmt = select(Kategori.id).where(
            or_(Kategori.kullanici_id.is_(None), Kategori.kullanici_id == self.kullanici_id),
            func.lower(Kategori.ad) == ad.lower(),
            Kategori.tur == tur,
        )
        if haric_id is not None:
            stmt = stmt.where(Kategori.id != haric_id)
        return self.db.execute(stmt).first() is not None

    def kategori_ekle(self, veri: semalar.KategoriGirdi) -> semalar.KategoriCikti:
        if self._ayni_ad_var_mi(veri.ad, veri.tur):
            raise HTTPException(status_code=409, detail="Bu adla bir kategori zaten var")
        kategori = Kategori(kullanici_id=self.kullanici_id, ad=veri.ad.strip(), tur=veri.tur)
        self.db.add(kategori)
        self._kaydet()
        return kategori_cikti(kategori)

    def kategori_guncelle(self, kategori_id: int, veri: semalar.KategoriGirdi) -> semalar.KategoriCikti:
        kategori = self._kendi_kategorisi(kategori_id)
        if self._ayni_ad_var_mi(veri.ad, veri.tur, haric_id=kategori.id):
            raise HTTPException(status_code=409, detail="Bu adla bir kategori zaten var")
        if veri.tur != kategori.tur and self._kategori_kullaniliyor(kategori.id):
            raise HTTPException(status_code=409, detail="İşlemi olan kategorinin türü değiştirilemez")
        kategori.ad, kategori.tur = veri.ad.strip(), veri.tur
        self._kaydet()
        return kategori_cikti(kategori)

    def _kategori_kullaniliyor(self, kategori_id: int) -> bool:
        islem = select(Islem.id).where(Islem.kategori_id == kategori_id).limit(1)
        butce = select(Butce.id).where(Butce.kategori_id == kategori_id).limit(1)
        return self.db.execute(islem).first() is not None or self.db.execute(butce).first() is not None

    def kategori_sil(self, kategori_id: int) -> None:
        kategori = self._kendi_kategorisi(kategori_id)
        if self._kategori_kullaniliyor(kategori.id):
            raise HTTPException(status_code=409, detail="Bu kategoride işlem ya da bütçe var, önce onları silin")
        self.db.delete(kategori)
        self._kaydet()

    # ------------------------------------------------------------------ işlemler
    def islemleri_listele(
        self, *, baslangic: str | None, bitis: str | None, hesap_id: int | None,
        kategori_id: int | None, tur: str | None, sayfa: int, boyut: int,
    ) -> semalar.IslemSayfasi:
        kosullar = [Islem.kullanici_id == self.kullanici_id]
        if baslangic:
            kosullar.append(Islem.tarih >= baslangic)
        if bitis:
            kosullar.append(Islem.tarih <= bitis)
        if hesap_id is not None:
            kosullar.append(Islem.hesap_id == hesap_id)
        if kategori_id is not None:
            kosullar.append(Islem.kategori_id == kategori_id)
        if tur:
            kosullar.append(Kategori.tur == tur)

        toplam = self.db.scalar(
            select(func.count()).select_from(Islem).join(Kategori, Islem.kategori_id == Kategori.id).where(*kosullar)
        ) or 0
        stmt = (
            select(Islem)
            .join(Kategori, Islem.kategori_id == Kategori.id)
            .options(joinedload(Islem.kategori), joinedload(Islem.hesap))
            .where(*kosullar)
            .order_by(Islem.tarih.desc(), Islem.id.desc())
            .offset((sayfa - 1) * boyut)
            .limit(boyut)
        )
        kayitlar = [semalar.IslemCikti.model_validate(i, from_attributes=True) for i in self.db.execute(stmt).scalars()]
        return semalar.IslemSayfasi(kayitlar=kayitlar, toplam=toplam, sayfa=sayfa, boyut=boyut)

    def islemleri_disa_aktar(self) -> list[Islem]:
        stmt = (
            select(Islem)
            .options(joinedload(Islem.kategori), joinedload(Islem.hesap))
            .where(Islem.kullanici_id == self.kullanici_id)
            .order_by(Islem.tarih, Islem.id)
        )
        return list(self.db.execute(stmt).scalars())

    def islem_getir(self, islem_id: int) -> semalar.IslemCikti:
        return semalar.IslemCikti.model_validate(self._islem(islem_id), from_attributes=True)

    def islem_ekle(self, veri: semalar.IslemGirdi) -> semalar.IslemCikti:
        # Tuzak: ilişkili kayıtları denetlemeden eklemek, başkasının bakiyesini değiştirmeye izin verir.
        self._hesap(veri.hesap_id)
        self._gorunur_kategori(veri.kategori_id)
        islem = Islem(kullanici_id=self.kullanici_id, **veri.model_dump())
        self.db.add(islem)
        self._kaydet()
        return self.islem_getir(islem.id)

    def islem_guncelle(self, islem_id: int, veri: semalar.IslemGirdi) -> semalar.IslemCikti:
        islem = self._islem(islem_id)
        self._hesap(veri.hesap_id)
        self._gorunur_kategori(veri.kategori_id)
        for alan, deger in veri.model_dump().items():
            setattr(islem, alan, deger)
        self._kaydet()
        self.db.refresh(islem)
        return self.islem_getir(islem.id)

    def islem_sil(self, islem_id: int) -> None:
        self.db.delete(self._islem(islem_id))
        self._kaydet()

    # ------------------------------------------------------------------ bütçeler ve rapor
    def aylik_toplamlar(self, ay: str) -> dict[int, int]:
        """Kullanıcının o aydaki işlemlerini tek sorguyla çekip kategori bazında Python'da toplar."""
        bas, son = ay_araligi(ay)
        stmt = select(Islem).where(
            Islem.kullanici_id == self.kullanici_id,  # bu koşul unutulursa herkesin harcaması toplanır
            Islem.tarih >= bas,
            Islem.tarih <= son,
        )
        toplamlar: dict[int, int] = {}
        for islem in self.db.execute(stmt).scalars():
            toplamlar[islem.kategori_id] = toplamlar.get(islem.kategori_id, 0) + islem.tutar_kurus
        return toplamlar

    def butceleri_listele(self, ay: str) -> list[semalar.ButceCikti]:
        ay_dogrula(ay)
        toplamlar = self.aylik_toplamlar(ay)
        stmt = (
            select(Butce)
            .options(joinedload(Butce.kategori))
            .where(Butce.kullanici_id == self.kullanici_id, Butce.ay == ay)
            .order_by(Butce.id)
        )
        sonuc = []
        for butce in self.db.execute(stmt).scalars():
            cikti = semalar.ButceCikti.model_validate(butce, from_attributes=True)
            cikti.harcanan_kurus = toplamlar.get(butce.kategori_id, 0)
            sonuc.append(cikti)
        return sonuc

    def _butce_cikti(self, butce: Butce) -> semalar.ButceCikti:
        cikti = semalar.ButceCikti.model_validate(butce, from_attributes=True)
        cikti.harcanan_kurus = self.aylik_toplamlar(butce.ay).get(butce.kategori_id, 0)
        return cikti

    def butce_ekle(self, veri: semalar.ButceGirdi) -> semalar.ButceCikti:
        kategori = self._gorunur_kategori(veri.kategori_id)
        if kategori.tur != "gider":
            raise HTTPException(status_code=422, detail="Bütçe yalnız gider kategorilerine konabilir")
        # Önce uygulama kodunda sorgula; aynı anda gelen iki istek için veritabanı kısıtı yedektir.
        mevcut = self.db.execute(
            select(Butce.id).where(
                Butce.kullanici_id == self.kullanici_id,
                Butce.kategori_id == veri.kategori_id,
                Butce.ay == veri.ay,
            )
        ).first()
        if mevcut is not None:
            raise HTTPException(status_code=409, detail="Bu kategori için bu ay zaten bir bütçe var")
        butce = Butce(kullanici_id=self.kullanici_id, **veri.model_dump())
        self.db.add(butce)
        self._kaydet("Bu kategori için bu ay zaten bir bütçe var")
        return self._butce_cikti(butce)

    def butce_guncelle(self, butce_id: int, veri: semalar.ButceGuncelle) -> semalar.ButceCikti:
        butce = self._butce(butce_id)
        butce.sinir_kurus = veri.sinir_kurus
        self._kaydet()
        return self._butce_cikti(butce)

    def butce_sil(self, butce_id: int) -> None:
        self.db.delete(self._butce(butce_id))
        self._kaydet()

    def aylik_rapor(self, ay: str) -> semalar.AylikRapor:
        ay_dogrula(ay)
        toplamlar = self.aylik_toplamlar(ay)
        sinirlar = {
            b.kategori_id: b.sinir_kurus
            for b in self.db.execute(
                select(Butce).where(Butce.kullanici_id == self.kullanici_id, Butce.ay == ay)
            ).scalars()
        }
        kategori_idleri = set(toplamlar) | set(sinirlar)
        kategoriler = {
            k.id: k for k in self.db.execute(select(Kategori).where(Kategori.id.in_(kategori_idleri))).scalars()
        }
        gelir = sum(t for kid, t in toplamlar.items() if kategoriler[kid].tur == "gelir")
        gider = sum(t for kid, t in toplamlar.items() if kategoriler[kid].tur == "gider")
        satirlar = [
            semalar.KategoriToplami(
                kategori_id=kid, kategori_ad=kategoriler[kid].ad, tur=kategoriler[kid].tur,
                toplam_kurus=toplamlar.get(kid, 0), sinir_kurus=sinirlar.get(kid),
            )
            for kid in kategori_idleri
        ]
        satirlar.sort(key=lambda s: (s.tur, -s.toplam_kurus, s.kategori_ad))
        return semalar.AylikRapor(
            ay=ay, toplam_gelir_kurus=gelir, toplam_gider_kurus=gider, net_kurus=gelir - gider,
            kategoriler=satirlar,
        )


def kategori_cikti(kategori: Kategori) -> semalar.KategoriCikti:
    return semalar.KategoriCikti(
        id=kategori.id, ad=kategori.ad, tur=kategori.tur, varsayilan=kategori.kullanici_id is None
    )


def butce_servisi(
    db: Annotated[Session, Depends(get_db)],
    kullanici: Annotated[Kullanici, Depends(kullanici_gerekli)],
) -> ButceServisi:
    return ButceServisi(db, kullanici_id=kullanici.id)


Servis = Annotated[ButceServisi, Depends(butce_servisi)]
