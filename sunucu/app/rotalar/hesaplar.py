from fastapi import APIRouter, Response, status

from app.semalar import HesapCikti, HesapGirdi
from app.servis import Servis

router = APIRouter(prefix="/hesaplar", tags=["Hesaplar"])


@router.get("", response_model=list[HesapCikti])
def listele(servis: Servis):
    return servis.hesaplari_listele()


@router.post("", response_model=HesapCikti, status_code=status.HTTP_201_CREATED)
def ekle(veri: HesapGirdi, servis: Servis):
    return servis.hesap_ekle(veri)


@router.get("/{hesap_id}", response_model=HesapCikti)
def getir(hesap_id: int, servis: Servis):
    return servis.hesap_getir(hesap_id)


@router.put("/{hesap_id}", response_model=HesapCikti)
def guncelle(hesap_id: int, veri: HesapGirdi, servis: Servis):
    return servis.hesap_guncelle(hesap_id, veri)


@router.delete("/{hesap_id}", status_code=status.HTTP_204_NO_CONTENT)
def sil(hesap_id: int, servis: Servis) -> Response:
    servis.hesap_sil(hesap_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
