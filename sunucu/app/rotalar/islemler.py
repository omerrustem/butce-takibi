import csv
import io
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.semalar import IslemCikti, IslemGirdi, IslemSayfasi
from app.servis import Servis

router = APIRouter(prefix="/islemler", tags=["İşlemler"])

TarihSorgusu = Annotated[str | None, Query(pattern=r"^\d{4}-\d{2}-\d{2}$")]


@router.get("", response_model=IslemSayfasi)
def listele(
    servis: Servis,
    baslangic: TarihSorgusu = None,
    bitis: TarihSorgusu = None,
    hesap_id: Annotated[int | None, Query(alias="hesapId")] = None,
    kategori_id: Annotated[int | None, Query(alias="kategoriId")] = None,
    tur: Literal["gelir", "gider"] | None = None,
    sayfa: Annotated[int, Query(ge=1)] = 1,
    boyut: Annotated[int, Query(ge=1, le=100)] = 20,
):
    return servis.islemleri_listele(
        baslangic=baslangic, bitis=bitis, hesap_id=hesap_id, kategori_id=kategori_id,
        tur=tur, sayfa=sayfa, boyut=boyut,
    )


# Sabit yollu rota, /{islem_id} rotasından ÖNCE tanımlanmalı; yoksa "disa-aktar" int'e çevrilemez ve 422 alınır.
@router.get("/disa-aktar", response_class=Response)
def disa_aktar(servis: Servis) -> Response:
    """Ek puan (E4): kullanıcının tüm işlemlerini CSV olarak indirir."""
    tampon = io.StringIO()
    yazici = csv.writer(tampon, delimiter=";")
    yazici.writerow(["tarih", "hesap", "kategori", "tur", "tutar_tl", "aciklama"])
    for islem in servis.islemleri_disa_aktar():
        tl = f"{islem.tutar_kurus // 100},{islem.tutar_kurus % 100:02d}"
        yazici.writerow([islem.tarih, islem.hesap_ad, islem.kategori_ad, islem.tur, tl, islem.aciklama])
    return Response(
        content="﻿" + tampon.getvalue(),  # BOM: Excel Türkçe karakterleri doğru açsın
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="islemler.csv"'},
    )


@router.post("", response_model=IslemCikti, status_code=status.HTTP_201_CREATED)
def ekle(veri: IslemGirdi, servis: Servis):
    return servis.islem_ekle(veri)


@router.get("/{islem_id}", response_model=IslemCikti)
def getir(islem_id: int, servis: Servis):
    return servis.islem_getir(islem_id)


@router.put("/{islem_id}", response_model=IslemCikti)
def guncelle(islem_id: int, veri: IslemGirdi, servis: Servis):
    return servis.islem_guncelle(islem_id, veri)


@router.delete("/{islem_id}", status_code=status.HTTP_204_NO_CONTENT)
def sil(islem_id: int, servis: Servis) -> Response:
    servis.islem_sil(islem_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
