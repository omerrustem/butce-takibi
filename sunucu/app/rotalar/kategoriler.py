from fastapi import APIRouter, Response, status

from app.semalar import KategoriCikti, KategoriGirdi
from app.servis import Servis

router = APIRouter(prefix="/kategoriler", tags=["Kategoriler"])


@router.get("", response_model=list[KategoriCikti])
def listele(servis: Servis):
    """Varsayılan kategoriler + kullanıcının kendi kategorileri."""
    return servis.kategorileri_listele()


@router.post("", response_model=KategoriCikti, status_code=status.HTTP_201_CREATED)
def ekle(veri: KategoriGirdi, servis: Servis):
    return servis.kategori_ekle(veri)


@router.put("/{kategori_id}", response_model=KategoriCikti)
def guncelle(kategori_id: int, veri: KategoriGirdi, servis: Servis):
    return servis.kategori_guncelle(kategori_id, veri)


@router.delete("/{kategori_id}", status_code=status.HTTP_204_NO_CONTENT)
def sil(kategori_id: int, servis: Servis) -> Response:
    servis.kategori_sil(kategori_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
