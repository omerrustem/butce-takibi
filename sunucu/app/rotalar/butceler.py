from fastapi import APIRouter, Response, status

from app.semalar import ButceCikti, ButceGirdi, ButceGuncelle
from app.servis import Servis

router = APIRouter(prefix="/butceler", tags=["Bütçeler"])


@router.get("", response_model=list[ButceCikti])
def listele(ay: str, servis: Servis):
    return servis.butceleri_listele(ay)


@router.post("", response_model=ButceCikti, status_code=status.HTTP_201_CREATED)
def ekle(veri: ButceGirdi, servis: Servis):
    return servis.butce_ekle(veri)


@router.put("/{butce_id}", response_model=ButceCikti)
def guncelle(butce_id: int, veri: ButceGuncelle, servis: Servis):
    return servis.butce_guncelle(butce_id, veri)


@router.delete("/{butce_id}", status_code=status.HTTP_204_NO_CONTENT)
def sil(butce_id: int, servis: Servis) -> Response:
    servis.butce_sil(butce_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
